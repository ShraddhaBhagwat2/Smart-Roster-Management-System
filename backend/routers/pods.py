from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import PodCreate, PodResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/pods", tags=["Pods"])


@router.get("/", response_model=list[PodResponse])
def get_pods(db: Session = Depends(get_db)):
    return db.query(models.Pod).order_by(models.Pod.id).all()


@router.get("/{pod_id}", response_model=PodResponse)
def get_pod(pod_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.Pod, pod_id, "Pod")


@router.post("/", response_model=PodResponse, status_code=status.HTTP_201_CREATED)
def create_pod(data: PodCreate, db: Session = Depends(get_db)):
    pod = models.Pod(**data.model_dump())
    db.add(pod)
    save(db)
    db.refresh(pod)

    return pod


@router.put("/{pod_id}", response_model=PodResponse)
def update_pod(pod_id: int, data: PodCreate, db: Session = Depends(get_db)):
    pod = get_or_404(db, models.Pod, pod_id, "Pod")

    for key, value in data.model_dump().items():
        setattr(pod, key, value)

    save(db)
    db.refresh(pod)

    return pod


@router.delete("/{pod_id}")
def delete_pod(pod_id: int, db: Session = Depends(get_db)):
    pod = get_or_404(db, models.Pod, pod_id, "Pod")

    if db.query(models.Employee).filter_by(pod_id=pod_id).first():
        raise HTTPException(
            status_code=409,
            detail="Move employees to another pod before deleting this pod."
        )

    db.delete(pod)
    save(db)

    return {"message": "Pod deleted successfully."}