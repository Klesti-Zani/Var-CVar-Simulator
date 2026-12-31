from fastapi import APIRouter, HTTPException
import yfinance as yf
import numpy as np
import pandas as pd
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
import time
from scipy import stats 

router = APIRouter()

POPULAR_TICKERS = ["AAPL", "NVDA"]
_quote_cache = {}
QUOTE_TTL = 300
def _quote_summary(symbol: str):
    cached = _quote_cache.get(symbol)
    if cached and time.time() - cached[0] < QUOTE_TTL:
        return cached[1]
    try:
        info = yf.Ticker(symbol).info
        website = info.get("website") or ""
        domain = urlparse(website).netloc.removeprefix("www.") if website else ""
        change = info.get("regularMarketChangePercent")
        result = {
            "symbol": symbol,
            "name": info.get("longName") or info.get("shortName") or symbol,
            "changePercent": float(change) if change is not None else None,
            "logo": f"https://www.google.com/s2/favicons?domain={domain}&sz=128" if domain else None,
        }
    except Exception:
        result = {"symbol": symbol, "name": symbol, "changePercent": None, "logo": None}
    _quote_cache[symbol] = (time.time(), result)
    return result

@router.get("/api/search")
def search_stocks(q: str = ""):
    q = q.strip()
    if q:
        try:
            quotes = yf.Search(q, max_results=8, news_count=0).quotes
        except Exception:
            quotes = []
        symbols = [x["symbol"] for x in quotes if x.get("quoteType") == "EQUITY" and x.get("symbol")][:6]
    else:
        symbols = POPULAR_TICKERS
    with ThreadPoolExecutor(max_workers=8) as pool:
        return list(pool.map(_quote_summary, symbols))
@router.get("/api/asset/{ticker}/")
def get_asset_data(ticker: str, period: str = "5y"):

  ticker = ticker.upper()
  df = yf.download(ticker, period=period, progress=False)
  if df.empty:
      raise HTTPException(status_code=404, detail=f"Ticker '{ticker}' non trovato o privo di dati.")
  if isinstance(df.columns, pd.MultiIndex):
      df.columns = df.columns.get_level_values(0)
  df['Log_Return'] = np.log(df['Close'] / df['Close'].shift(1))
  df = df.dropna()
  if df.empty or not np.isfinite(df['Log_Return']).all():
      raise HTTPException(status_code=422, detail=f"Dati insufficienti o non validi per '{ticker}'.")
  mean_return = df['Log_Return'].mean()
  std_return = df['Log_Return'].std()

  # historical VaR and CVaR
  def historicalVar(df, alpha=0.05):
      return df['Log_Return'].quantile(alpha)
  def historicalCVar(df, alpha=0.05):
      var = historicalVar(df, alpha)
      return df[df['Log_Return'] <= var]['Log_Return'].mean()

  # parametric VaR and CVaR  
  def var_parametric(Return, Std, distribution='normal', alpha=5, dof=6):
      if distribution=='normal':
          Var = stats.norm.ppf(1-alpha/100)*Std-Return #tanto è simmetrico gaussiana, quindi va bene 1-alpha
      elif distribution=='t-distribution':
          nu=dof
          Var = np.sqrt((nu-2)/nu)*stats.t.ppf(1-alpha/100, nu)*Std-Return
      else:
          raise TypeError('Distribution not supported')
      return Var
  def cvar_parametric(Return, Std, distribution='normal', alpha=5, dof=6):
      if distribution=='normal':
          CVar = (alpha/100)**-1*stats.norm.pdf(stats.norm.ppf(alpha/100))*Std-Return
      elif distribution=='t-distribution':
          nu=dof
          q = stats.t.ppf(alpha / 100, nu)
          CVar = np.sqrt((nu - 2) / nu) * (nu + q**2) / (nu - 1) * stats.t.pdf(q, nu) / (alpha / 100) * Std - Return
      else:
          raise TypeError('Distribution not supported')
      return CVar

  # montercarlo var and cvar
  def monteCarloVarCVar(Return, Std, simulations=1000, alpha=0.05):
    simulated_returns = np.random.default_rng().normal(
        loc=Return,
        scale=Std,
        size=simulations
    )
    var = -np.quantile(simulated_returns, alpha)
    cvar = -simulated_returns[simulated_returns <= -var].mean()
    return var, cvar, simulated_returns.tolist()

  histVar = -historicalVar(df)
  histCVar = -historicalCVar(df)
  initial_investment = 100000
  normalParametricVar = var_parametric(mean_return, std_return, distribution='normal')
  normalParametricCVar = cvar_parametric(mean_return, std_return, distribution='normal')
  tParametricVar = var_parametric(mean_return, std_return, distribution='t-distribution')
  tParametricCVar = cvar_parametric(mean_return, std_return, distribution='t-distribution')
  monteCarloVar, monteCarloCVar, simulated_returns = monteCarloVarCVar(mean_return, std_return)
  histvar_amount = -initial_investment * histVar
  histcvar_amount = initial_investment * histCVar
  normalVarAmount = initial_investment * normalParametricVar
  normalCVarAmount = initial_investment * normalParametricCVar
  tVarAmount = initial_investment * tParametricVar
  tCVarAmount = initial_investment * tParametricCVar
  monteCarloVarAmount = initial_investment * monteCarloVar
  monteCarloCVarAmount = initial_investment * monteCarloCVar

  return {
      "ticker": ticker,
      "simulated_returns": simulated_returns,
      "meanReturn": mean_return,
      "initialInvestment": initial_investment,
      "histVar": histVar,
      "histCVar": histCVar,
      "normalParametricVar": normalParametricVar,
      "normalParametricCVar": normalParametricCVar,
      "tParametricVar": tParametricVar,
      "tParametricCVar": tParametricCVar,
      "monteCarloVar": monteCarloVar,
      "monteCarloCVar": monteCarloCVar,
      "histVarAmount": histvar_amount,
      "histCVarAmount": histcvar_amount,
      "normalVarAmount": normalVarAmount,
      "normalCVarAmount": normalCVarAmount,
      "tVarAmount": tVarAmount,
      "tCVarAmount": tCVarAmount,
      "monteCarloVarAmount": monteCarloVarAmount,
      "monteCarloCVarAmount": monteCarloCVarAmount
  }