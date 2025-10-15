🤖 AI Customer Support Bot

This project simulates an AI-powered customer support assistant capable of handling FAQs, maintaining conversational context, and escalating queries when necessary.

It uses a simple backend built with Node.js, Express, MongoDB, and OpenAI API, designed to demonstrate conversational logic and session tracking.

🧠 Objective

Simulate customer support interactions using AI for FAQs and escalation scenarios.

Retain contextual memory within sessions.

Trigger escalation when the query cannot be answered confidently.

⚙️ Tech Stack
Component	Technology Used
Backend	Node.js, Express.js
Database	MongoDB
AI Model	OpenAI API (LLM)
Testing	Postman
Environment Management	dotenv

🔐 Environment Variables

Create a .env file in the root directory and add:

PORT=5000
MONGO_URI=your_mongodb_connection_string
OPENAI_API_KEY=your_openai_api_key


⚠️ Note: Do not commit your real .env file.
Instead, create a .env.example file for GitHub with placeholder values.