from flask import Flask, request, jsonify
from flask_cors import CORS
from scorer import score_resumes

app = Flask(__name__)
CORS(app)

@app.route('/score', methods=['POST'])
def score():
    try:
        data = request.json
        jd = data['jd']
        resumes = data['resumes']
        results = score_resumes(jd, resumes)
        return jsonify({'results': results})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/health')
def health():
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5002)
