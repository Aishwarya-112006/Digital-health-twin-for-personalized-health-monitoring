import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.app.services.diabetes_service import (
    ModelUnavailableError,
    get_model_info,
    get_threshold,
    predict_diabetes,
)

logger = logging.getLogger(__name__)
router = APIRouter()


class DiabetesInput(BaseModel):
    age: int = Field(..., ge=18, le=120)
    gender: int = Field(..., ge=1, le=2)
    bmi: float = Field(..., ge=10, le=80)
    systolic_bp: float = Field(..., ge=50, le=300)
    diastolic_bp: float = Field(..., ge=20, le=200)
    cholesterol: float = Field(..., ge=50, le=600)


@router.get("/model/info")
def model_info():
    """Report which model is currently deployed (no personal data)."""
    try:
        info = get_model_info()
        threshold = get_threshold()
    except ModelUnavailableError:
        logger.exception("Diabetes model unavailable")
        raise HTTPException(
            status_code=503,
            detail="The prediction model is temporarily unavailable.",
        )

    return {
        "status": "success",
        "data": {**info, "threshold": threshold},
    }


@router.post("/predict/diabetes")
def diabetes_prediction(data: DiabetesInput):
    health_data = {
        "RIDAGEYR": data.age,
        "RIAGENDR": data.gender,
        "BMXBMI": data.bmi,
        "BPXOSY1": data.systolic_bp,
        "BPXODI1": data.diastolic_bp,
        "LBXTC": data.cholesterol,
    }

    try:
        result = predict_diabetes(health_data)
    except ModelUnavailableError:
        logger.exception("Diabetes model unavailable")
        raise HTTPException(
            status_code=503,
            detail="The prediction model is temporarily unavailable.",
        )
    except Exception:
        logger.exception("Diabetes prediction failed")
        raise HTTPException(
            status_code=500,
            detail="Prediction failed. Please try again later.",
        )

    return {"status": "success", "data": result}
