# AlgoForge

AlgoForge is a browser-based trading strategy generator that turns user inputs into AI-assisted algorithm ideas and script-ready output for multiple markets and programming languages.

The project includes a frontend UI for selecting strategy parameters and a Node.js backend that calls a local Ollama model, with optional DeepSeek and Gemini fallbacks, to generate trading logic. The app is designed for quick experimentation with market conditions, candlestick setups, risk rules, and executable strategy scripts.

## Features

- AI-powered strategy generation with live token streaming
- Local Ollama model support, with optional cloud provider fallbacks
- Multi-market support for forex, crypto, stocks, commodities, and indices
- Multiple output languages: Python, MQL5, Java, C, and C++
- Candlestick pattern selection
- Support and resistance logic
- Risk management controls
- Stop-loss and take-profit configuration
- Copy and download generated code
- Responsive modern interface
- Automatic fallback to configured DeepSeek or Gemini APIs if Ollama is unavailable

## Tech stack

- HTML, CSS, and JavaScript frontend
- Express.js backend
- Node.js server runtime
- Ollama local model integration
- OpenAI-compatible DeepSeek integration
- Google Gemini integration
- dotenv environment configuration

## Project structure

```bash
HTML_FILES/
├── index.html
├── generateScript.mjs
├── script.js
├── gemini.js
├── .env
├── .env_example
├── Dockerfile
├── package.json
├── README.md
├── SECURITY.md
├── image(13).png
└── node_modules/
```

## Prerequisites

- Node.js 18+
- npm
- Ollama installed and running for local generation
- Optional DeepSeek or Gemini API keys for cloud fallback

## Installation

1. Clone the repository:

```bash
git clone <your-repo-url>
cd HTML_FILES
```

2. Install dependencies:

```bash
npm install
```

3. Install and start Ollama, then download the default coding model:

```bash
ollama pull beru:latest
ollama serve
```

4. Create your environment file:

```bash
cp .env_example .env
```

5. Configure the local model in `.env`. Cloud keys are optional and are only used as fallbacks:

```env
# Ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=beru:latest

# DeepSeek
DEEPSEEK_API_KEY_1=your_key_here
DEEPSEEK_API_KEY_2=
DEEPSEEK_API_KEY_3=

# Gemini
GEMINI_API_KEY_1=your_key_here
GEMINI_API_KEY_2=
GEMINI_API_KEY_3=

PORT=3000
```

## Running the app

Start the server:

```bash
npm start
```

The app will run on the configured port, defaulting to `3000` unless you override it in `.env`.

Then open:

```text
http://localhost:3000
```

## Docker

Docker runs the AlgoForge web server in a container. Ollama runs separately on the host; the model is not included in the image. Pull the model configured in `.env` before starting Ollama:

```bash
ollama pull beru:latest
```

On Linux, make Ollama reachable from the Docker bridge. Ollama does not provide authentication by default, so allow access only from trusted local networks and restrict inbound access with your firewall:

```bash
OLLAMA_HOST=0.0.0.0:11434 ollama serve
```

Build the image from the project directory:

```bash
docker build -t algoforge .
```

Run the web server and pass your local environment settings into the container:

```bash
docker run --rm --name algoforge \
  -p 3000:3000 \
  --add-host=host.docker.internal:host-gateway \
  --env-file .env \
  -e OLLAMA_BASE_URL=http://host.docker.internal:11434 \
  algoforge
```

Open [http://localhost:3000](http://localhost:3000). On Docker Desktop, `host.docker.internal` is built in, so omit the `--add-host` option. Set `OLLAMA_BASE_URL` to the address reachable from the container if Ollama runs on another machine. The `.dockerignore` file prevents local `.env` files and `node_modules` from being copied into the image; pass secrets at runtime with `--env-file` instead.

## How it works

- The frontend collects strategy inputs such as market, language, risk profile, and pattern preferences.
- The browser sends a prompt to the backend API.
- The backend sends the prompt to Ollama's streaming generate endpoint.
- The frontend displays each generated token as it arrives.
- If Ollama is unavailable before generation starts, configured DeepSeek or Gemini providers are used as fallbacks.
- The completed response can be copied or downloaded.

## API endpoint

The backend exposes a streaming endpoint:

```http
POST /api/generate
```

Example request body:

```json
{
  "prompt": "Generate a Python breakout strategy for BTCUSD with risk management and entry rules."
}
```

Responses use Server-Sent Events. For example:

```text
data: {"type":"provider","provider":"Ollama"}

data: {"type":"token","text":"...generated text..."}

data: {"type":"done"}
```

## Notes

- The app is intended for strategy generation and educational use.
- AI-generated trading ideas should be reviewed carefully before live use.
- API keys are loaded from `.env` and should not be committed to source control.

## License

This project is licensed under the ISC license unless otherwise specified.

---

# 📄 Output

After generation, three tabs become available.

## 📄 Script

View the complete source code.

You can

- Copy
- Download

---

## 📖 Explanation

Understand how the strategy works.

Includes

- Entry Logic
- Exit Logic
- Risk Management
- Support & Resistance
- Pattern Detection

---

## 📊 Backtest Notes

View

- Estimated Win Rate
- Profit Factor
- Drawdown
- Expected Signals
- Deployment Checklist

---

# 🔗 Connect Broker (Optional)

Scroll to the **Broker** section.

Choose your broker.

Examples

- MetaTrader 5
- Binance
- Bybit
- OANDA
- Interactive Brokers
- Kraken
- Alpaca

Enter your API credentials.

Click

```
Connect
```

The broker will appear as **Connected**.

---

# 📥 Download the Generated Code

Click

```
⬇ Download
```

The script will automatically be saved with the correct extension.

Example

```
strategy.py
```

or

```
strategy.mq5
```

or

```
strategy.java
```

---

# 🎉 You're Done!

Your AI-generated trading strategy is now ready for:

- Backtesting
- Paper Trading
- Demo Account Testing
- Live Deployment (after proper testing)

# 🤝 Contributing

Pull requests are welcome.

For major changes, please open an issue first to discuss your ideas.

# 👨‍💻 Author

**Shibanshu Das**

---

# ⭐ Support

If you found this project useful, please consider giving it a ⭐ on GitHub.

---

<div align="center">

## ⚡ AlgoForge

### AI Trading Script Generator

Built with ❤️ for Algorithmic Traders

</div>#
