from fastapi import FastAPI
from api.routes import categories, products, storage, users, cart
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    # TO DO: update origins to deployed frontends domain
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

app.include_router(categories.router)
app.include_router(products.router)
app.include_router(storage.router)
app.include_router(users.router)
app.include_router(cart.router)
