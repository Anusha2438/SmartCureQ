# SmartCure Q - AI features

1. Copy these files over your project (keep your own backend/.env), then add to backend/.env:
       ANTHROPIC_API_KEY=your_key      (optional - everything has a rule-based fallback)
       AI_MODEL=claude-haiku-5-5
2. cd backend && npm start   (new DB columns/tables are created automatically)
3. Optional demo history for the wait predictor:  node seedAIDemoData.js   (remove: --remove)

| Feature | Where |
|---|---|
| Adaptive wait-time prediction (replaces patients x 10 min) | backend/src/ai/waitPredictor.js, tokenRoutes.js |
| Symptom triage + best-doctor ranking (any language) | backend/src/ai/triage.js, POST /api/ai/triage, frontend/ai-assistant.js |
| Multilingual alerts | backend/src/ai/alerts.js, notificationHelper.js, PUT /api/ai/language |
| Admin AI insights | backend/src/ai/insights.js, GET /api/ai/insights, frontend/ai-insights.js |
