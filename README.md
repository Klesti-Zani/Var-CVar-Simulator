# VaR & CVaR Simulator

An educational application for exploring stock risk. It compares historical,
parametric, and Monte Carlo estimates of Value at Risk (VaR) and Conditional
VaR (CVaR, also called Expected Shortfall) for a single stock.

**Stack:** React, Vite, Recharts · Python, FastAPI, pandas, NumPy, SciPy,
yfinance

## Features

| Method | How VaR and CVaR are estimated |
| --- | --- |
| Historical | Empirical 5% quantile of daily returns and the average of the returns at or below it |
| Parametric, Normal | Closed-form formulas using the historical mean and standard deviation |
| Parametric, Student's t | Closed-form formulas with 6 degrees of freedom, rescaled to the historical standard deviation |
| Monte Carlo | 1,000 returns drawn from a normal distribution, with a histogram that highlights the tail and marks the VaR threshold |

## Methodology and limitations

- Daily log returns over five years, a one-day horizon, and a 95% confidence
  level.
- Amounts refer to a notional investment of 100,000 and are a linear
  approximation (investment × log return).
- The normal model can understate rare, severe losses.
- Volatility clustering and regime changes are not modeled.
- Monte Carlo uses no fixed random seed, so results change between requests.
- VaR backtesting is not implemented.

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
