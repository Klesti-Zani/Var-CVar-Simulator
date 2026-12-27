# VaR & CVaR Simulator

An educational application for exploring stock risk. It calculates historical
VaR and CVaR using daily log returns, a 95% confidence level, and a notional
investment of 100,000. The parametric and Monte Carlo sections are still under
development. The frontend uses React and Vite; the backend uses Python and
FastAPI.

## Running locally

Python 3.14 and Node.js 24 were used. Open two terminals in the project
directory. In the first terminal, using PowerShell:

```powershell
cd backend
py -3.14 -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

In the second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the address shown by Vite. API documentation is available at
`http://127.0.0.1:8000/docs`. The frontend requires the backend on port 8000:
do not run another application on the same port at the same time.

## Data and limitations

Market data comes from Yahoo Finance via yfinance. The yfinance project is
intended for research and educational purposes and states that the Yahoo
Finance API is for personal use. Consult the
[yfinance terms and information](https://github.com/ranaroussi/yfinance)
before using or displaying data publicly. Data availability, accuracy, and
timeliness are not guaranteed.

This application is an educational demonstration, not financial advice.
Analyses are not guaranteed forecasts. The API is configured for local use,
not public deployment.
