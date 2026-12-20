from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from database import get_db
from schemas import BrandCreate, BrandResponse
from routers import get_or_404, save

router = APIRouter(prefix="/api/brands", tags=["Brands"])


@router.get("/", response_model=list[BrandResponse])
def get_brands(db: Session = Depends(get_db)):
    return db.query(models.Brand).order_by(models.Brand.id).all()


@router.get("/{brand_id}", response_model=BrandResponse)
def get_brand(brand_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, models.Brand, brand_id, "Brand")


@router.post("/", response_model=BrandResponse, status_code=status.HTTP_201_CREATED)
def create_brand(data: BrandCreate, db: Session = Depends(get_db)):
    brand = models.Brand(**data.model_dump())
    db.add(brand)
    save(db)
    db.refresh(brand)

    return brand


@router.put("/{brand_id}", response_model=BrandResponse)
def update_brand(brand_id: int, data: BrandCreate, db: Session = Depends(get_db)):
    brand = get_or_404(db, models.Brand, brand_id, "Brand")

    for key, value in data.model_dump().items():
        setattr(brand, key, value)

    save(db)
    db.refresh(brand)

    return brand


@router.delete("/{brand_id}")
def delete_brand(brand_id: int, db: Session = Depends(get_db)):
    brand = get_or_404(db, models.Brand, brand_id, "Brand")

    if db.query(models.Process).filter_by(brand_id=brand_id).first():
        raise HTTPException(
            status_code=409,
            detail="Delete or reassign the brand's processes first."
        )

    db.delete(brand)
    save(db)

    return {"message": "Brand deleted successfully."}