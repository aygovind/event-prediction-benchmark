from fastapi import FastAPI, Depends, HTTPException, Body
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session
from typing import List, Optional
import datetime

from .database import SessionLocal, engine, Event, Prediction, init_db

# Initialize DB
init_db()

app = FastAPI()

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# API Endpoints

@app.get("/api/events")
def get_events(db: Session = Depends(get_db)):
    events = db.query(Event).order_by(Event.created_at.desc()).all()
    return events

@app.post("/api/events")
def create_event(
    title: str = Body(...),
    category: str = Body(...),
    prompt: str = Body(...),
    event_date: str = Body(...),
    db: Session = Depends(get_db)
):
    try:
        date_obj = datetime.datetime.fromisoformat(event_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use ISO format.")
    
    event = Event(
        title=title,
        category=category,
        prompt=prompt,
        event_date=date_obj
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event

@app.get("/api/events/{event_id}")
def get_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    predictions = db.query(Prediction).filter(Prediction.event_id == event_id).all()
    return {
        "event": event,
        "predictions": predictions
    }

@app.post("/api/predictions")
def add_prediction(
    event_id: int = Body(...),
    model_name: str = Body(...),
    prediction: str = Body(...),
    reasoning: str = Body(...),
    is_user: bool = Body(False),
    db: Session = Depends(get_db)
):
    prediction_obj = Prediction(
        event_id=event_id,
        model_name=model_name,
        prediction=prediction,
        reasoning=reasoning,
        is_user=is_user
    )
    db.add(prediction_obj)
    db.commit()
    db.refresh(prediction_obj)
    return prediction_obj

@app.patch("/api/events/{event_id}/outcome")
def set_outcome(
    event_id: int,
    outcome: str = Body(...),
    db: Session = Depends(get_db)
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    event.outcome = outcome
    db.commit()
    db.refresh(event)
    return event

@app.delete("/api/events/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    db.delete(event)
    db.commit()
    return {"message": "Event deleted successfully"}

# Mount static files (will be useful later)
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/", response_class=HTMLResponse)
def root():
    with open("frontend/index.html", "r") as f:
        return f.read()

# Serve other frontend assets if needed
@app.get("/{path:path}")
def serve_frontend(path: str):
    # This is a fallback for SPA-like behavior or serving nested files
    import os
    file_path = os.path.join("frontend", path)
    if os.path.exists(file_path) and os.path.isfile(file_path):
        from fastapi.responses import FileResponse
        return FileResponse(file_path)
    return HTMLResponse(content=open("frontend/index.html").read())
