TODO: Implement BERT-based resume screening

1) Update AI engine dependencies
   - Modify hs3/hs/ai_engine/requirements.txt to include sentence-transformers.

2) Implement BERT scoring
   - Rewrite hs3/hs/ai_engine/scorer.py to use Sentence-BERT embeddings for JD vs resumes similarity.
   - Keep/retain keyword extraction logic so the frontend UI stays compatible.

3) Ensure stable score schema
   - Keep output fields: filename, score(0-100), category(High/Medium/Low), matchedKeywords, missingKeywords, keywordMatchRatio.

4) Fix missing backend endpoint
   - Update hs3/hs/backend/routes/recruiter.js to add POST /screen-custom.
   - Endpoint will accept FormData: jobDescription, qualifications, resumes[] (PDF/DOCX).
   - Parse files with extractPDF/extractDOCX and call AI engine /score.
   - Map response to match frontend expectations.

5) Validate integration
   - Run AI engine and backend.
   - Confirm POST /api/recruiter/screen-job/:jobId and POST /api/recruiter/screen-custom return JSON usable by screen-resumes.html.

6) Optional: only then remove any old screen-resume-related files (if truly redundant)

