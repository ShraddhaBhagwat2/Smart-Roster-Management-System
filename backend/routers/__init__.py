from fastapi import HTTPException
from sqlalchemy.orm import Session


def get_or_404(db: Session, model, object_id: int, label: str):
    obj = db.query(model).filter(model.id == object_id).first()

    if obj is None:
        raise HTTPException(
            status_code=404,
            detail=f"{label} with ID {object_id} not found."
        )

    return obj


def save(db: Session):
    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Database operation failed. Check for duplicate records or invalid relationships."
        ) from exc