from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from second_project.router import router

app = FastAPI(title="VaR & CVaR Simulator API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def read_root():
    return {"status": "VaR & CVaR Simulator API attiva"}


app.include_router(router)
