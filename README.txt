# AccentMaster — Vocabulary System

## Local এ চালাও (Windows)
1. `START.bat` এ double click করো
2. Browser এ যাও: http://localhost:3000
3. `emotions_10_words.json` upload করো test করতে

## Vercel এ Deploy করো (Free)
1. github.com এ account খোলো
2. এই folder টা GitHub এ upload করো
3. vercel.com এ GitHub দিয়ে login করো
4. "Import Project" → GitHub repo select করো
5. Environment Variables দাও:
   - ANTHROPIC_API_KEY = তোমার Claude API key
   - YOUTUBE_API_KEY = তোমার YouTube API key
   - API_TOKEN = AM-tk-7f3a9c2e (বা নিজের token)
6. Deploy click করো — ৩০ সেকেন্ডে live!

## অন্য Server এ Deploy (যেমন Railway, Render)
1. `npm install` চালাও
2. Environment Variables set করো
3. `npm start` দিয়ে চালাও

## API Endpoints
Base URL: https://তোমার-domain.vercel.app/api/vocab/v1

GET  /words?group=Emotions&token=AM-tk-7f3a9c2e
GET  /words?completed=true&token=AM-tk-7f3a9c2e
GET  /word/melancholy?token=AM-tk-7f3a9c2e
POST /complete/melancholy?token=AM-tk-7f3a9c2e  {score: 82}
GET  /stats?token=AM-tk-7f3a9c2e
GET  /youtube/melancholy?token=AM-tk-7f3a9c2e
POST /fix-pronunciation?token=AM-tk-7f3a9c2e  {word, complaint, ipa}
GET  /daily-report?token=AM-tk-7f3a9c2e

## JSON Upload Format
[
  {
    "word": "Melancholy",
    "group": "Emotions",
    "ipa": "/ˈmel.əŋ.kɑː.li/",
    "rank": 450,
    "part_of_speech": "Noun / Adjective",
    "bangla_phon": {
      "slow": "মেল · আং · কা · লি",
      "mid": "মেল-আং-কা-লি",
      "fast": "মেল-আংকা-লি",
      "stress": "কা"
    },
    "meanings": ["গভীর দুঃখ", "deep pensive sadness"],
    "sentences": ["She felt melancholy after the rain stopped.", "..."],
    "verb_forms": null
  }
]
