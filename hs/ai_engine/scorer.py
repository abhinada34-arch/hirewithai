import re

import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer

_COMMON_STOPWORDS = {
    'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'need', 'we', 'you',
    'i', 'he', 'she', 'it', 'they', 'them', 'their', 'this', 'that', 'these', 'those', 'as', 'from',
    'our', 'us', 'me', 'my', 'your', 'his', 'her', 'its',
}


def extract_keywords(text, vectorizer, top_n=15):
    """Extract top-weighted keywords from a text using a fitted TF-IDF vectorizer."""
    tfidf = vectorizer.transform([text])
    feature_names = np.array(vectorizer.get_feature_names_out())
    scores = tfidf.toarray()[0]
    top_indices = scores.argsort()[-top_n * 2:][::-1]

    keywords = []
    for i in top_indices:
        if scores[i] <= 0:
            continue
        kw = feature_names[i]
        if len(kw) < 2:
            continue
        if ' ' in kw:
            parts = kw.split()
            if any(p.lower() in _COMMON_STOPWORDS for p in parts):
                continue
        keywords.append(kw)
        if len(keywords) >= top_n:
            break

    return keywords


def find_keyword_matches(jd_keywords, resume_text):
    """Find which JD keywords are present in the resume text (case-insensitive)."""
    resume_lower = (resume_text or '').lower()
    matched = []
    missing = []

    for kw in jd_keywords:
        pattern = r'\b' + re.escape(kw.lower()) + r'\b'
        if re.search(pattern, resume_lower) or kw.lower() in resume_lower:
            matched.append(kw)
        else:
            missing.append(kw)

    return matched, missing


_model = None


def _get_model():
    global _model
    if _model is None:
        # Lightweight + good general English embedding model
        _model = SentenceTransformer('all-MiniLM-L6-v2')
    return _model


def _scale_to_0_100(similarities):
    """Map cosine similarity in [-1,1] to [0,100]."""
    sim = np.asarray(similarities, dtype=np.float32)
    sim01 = (sim + 1.0) / 2.0  # [-1,1] -> [0,1]
    scores = np.clip(sim01 * 100.0, 0.0, 100.0)
    return scores


def score_resumes(jd, resumes):
    if not resumes:
        return []

    model = _get_model()
    jd_text = str(jd or '').strip()
    resume_texts = [str(r.get('text', '') or '') for r in resumes]

    # 1) BERT/SBERT embedding similarity for ranking
    embeddings = model.encode([jd_text] + resume_texts, normalize_embeddings=True)
    jd_emb = embeddings[0:1]
    resume_embs = embeddings[1:]

    # normalized embeddings => cosine similarity == dot product
    similarities = (jd_emb @ resume_embs.T).flatten()
    scores = _scale_to_0_100(similarities)
    scores_int = scores.astype(int)

    # 2) TF-IDF keyword extraction for matched/missing keywords
    corpus = [jd_text] + resume_texts
    vectorizer = TfidfVectorizer(
        stop_words='english',
        max_features=5000,
        ngram_range=(1, 1),
    )
    vectorizer.fit(corpus)
    jd_keywords = extract_keywords(jd_text, vectorizer, top_n=20)

    results = []
    for i, score in enumerate(scores_int):
        category = 'High' if score >= 75 else 'Medium' if score >= 50 else 'Low'

        resume_text = resume_texts[i]
        matched, missing = find_keyword_matches(jd_keywords, resume_text)
        keyword_match_ratio = round(len(matched) / len(jd_keywords), 2) if jd_keywords else 0

        results.append({
            'filename': resumes[i]['filename'],
            'score': int(score),
            'category': category,
            'matchedKeywords': matched,
            'missingKeywords': missing,
            'keywordMatchRatio': keyword_match_ratio,
        })

    results.sort(key=lambda x: x['score'], reverse=True)
    return results

