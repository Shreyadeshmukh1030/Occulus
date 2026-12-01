"""
Occulus / RetinaAware — Clinical Screening Server & API Gateway
Complete REST API supporting dynamic multi-label inference, quality gating, Grad-CAM, database persistence,
analytics, and locked model performance metrics.
"""

import os
import json
import secrets
from typing import Optional, List, Any, Dict
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse

from pydantic import BaseModel
from backend.security import hash_password, verify_password
from backend.service import RetinaInferenceService
from backend.database import (
    get_all_screenings, get_screening_by_id, get_patients,
    create_patient, get_patient_screenings, get_patient_trends, get_analytics_summary,
    add_annotation, get_annotations, delete_annotation,
    update_screening_review, assign_screening_doctor,
    create_referral, get_referrals, get_hospital_operations_summary,
    create_user, get_user_by_email
)


PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
MAX_UPLOAD_BYTES = 12 * 1024 * 1024
app = FastAPI(title="RetinaAware Clinical Screening Engine", version="1.0.0")

# Enable full CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("OCCULUS_ALLOWED_ORIGINS", "http://localhost:5500,http://127.0.0.1:5500").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    # Preload model singleton once at server start
    RetinaInferenceService.get_instance()

@app.get("/api/status")
async def get_status():
    service = RetinaInferenceService.get_instance()
    return {
        "status": "online",
        "system": "RetinaAware Clinical Screening Platform",
        "model": "ConvNeXt-Tiny",
        "device": str(service.device),
        "thresholds": service.thresholds,
        "classes": service.class_names
    }

# -------------------------------------------------------------
# 1. Primary Screening & Analysis Route (Item 8 in prompt)
# -------------------------------------------------------------
@app.post("/api/screening/analyze")
async def analyze_screening(
    image: UploadFile = File(...),
    patient_id: str = Form("PT-00101"),
    patient_name: str = Form("Eleanor Vance"),
    age: int = Form(62),
    eye: str = Form("Left"),
    notes: Optional[str] = Form("")
):
    """
    Primary clinical screening endpoint:
    Decodes uploaded fundus image, assesses image quality, executes ConvNeXt-Tiny forward pass,
    applies validation-calibrated thresholds, generates Grad-CAM explainability, and stores to database.
    """
    if image.content_type and not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a standard retinal fundus image.")

    image_bytes = await image.read(MAX_UPLOAD_BYTES + 1)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 12 MB upload limit.")
    if len(image_bytes) < 100:
        raise HTTPException(status_code=400, detail="Uploaded file is empty or corrupted.")

    service = RetinaInferenceService.get_instance()
    result = service.analyze_screening(
        image_bytes=image_bytes,
        patient_id=patient_id,
        patient_name=patient_name,
        age=age,
        eye=eye,
        notes=notes or ""
    )

    if result.get("status") == "ERROR":
        raise HTTPException(status_code=400, detail=result.get("message", "Invalid image"))
    return result

# -------------------------------------------------------------
# 2. Dynamic Grad-CAM Explainability Route (Item 16 in prompt)
# -------------------------------------------------------------
@app.post("/api/screening/explain")
async def explain_condition(
    image: UploadFile = File(...),
    target_class: str = Form(...)
):
    """
    Generates dynamic Grad-CAM heatmap & overlay for a requested disease class.
    """
    image_bytes = await image.read(MAX_UPLOAD_BYTES + 1)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 12 MB upload limit.")
    service = RetinaInferenceService.get_instance()
    if target_class not in service.class_names:
        raise HTTPException(status_code=422, detail="Unknown target class.")
    explanation = service.explain_target_condition(image_bytes, target_class=target_class)
    return explanation

# Backward compatibility alias
@app.post("/api/screen")
async def screen_alias(file: UploadFile = File(...)):
    service = RetinaInferenceService.get_instance()
    image_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 12 MB upload limit.")
    res = service.analyze_screening(image_bytes=image_bytes)
    if res.get("status") == "ERROR":
        raise HTTPException(status_code=400, detail=res.get("message", "Invalid image"))
    if res.get("status") == "QUALITY_INSUFFICIENT":
        return {"success": False, **res}

    # Transform to legacy format if needed
    code_map = {"Normal": "N", "Diabetes": "D", "Glaucoma": "G", "Cataract": "C", "AMD": "A", "Hypertension": "H"}
    probs = {code_map[p["class_name"]]: p["probability"] for p in res["predictions"]}
    threshs = {code_map[p["class_name"]]: p["threshold"] for p in res["predictions"]}

    return {
        "success": True,
        "screening_id": res["screening_id"],
        "probabilities": probs,
        "thresholds": threshs,
        "raw_predictions": {p["class_name"]: p for p in res["predictions"]},
        "detected_conditions": res["summary"]["detected_conditions"],
        "is_normal": ("Normal" in res["summary"]["detected_conditions"]) or len(res["summary"]["detected_conditions"]) == 0,
        "quality": {
            "status": res["quality"]["label"],
            "qualityScore": res["quality"]["score"],
            "blurScore": res["quality"]["statistics"]["sharpness"],
            "brightness": res["quality"]["statistics"]["brightness"],
            "issues": res["quality"]["issues"],
            "suitable": res["quality"]["suitable_for_screening"]
        },
        "gradcam": {
            "target_class": res["explanation"]["target_class"],
            "heatmap": res["explanation"]["gradcam_heatmap"],
            "overlay": res["explanation"]["gradcam_overlay"]
        },
        "model_version": "1.0",
        "disclaimer": res["disclaimer"]
    }

# -------------------------------------------------------------
# 3. Screening Records & History Routes (Items 19, 20)
# -------------------------------------------------------------
@app.get("/api/screenings")
async def list_screenings(limit: int = 50):
    return get_all_screenings(limit=limit)

@app.get("/api/screenings/{screening_id}")
async def get_single_screening(screening_id: str):
    scr = get_screening_by_id(screening_id)
    if not scr:
        raise HTTPException(status_code=404, detail="Screening record not found.")
    return scr

# -------------------------------------------------------------
# 4. Patient Directory & Longitudinal Records (Item 21)
# -------------------------------------------------------------
class PatientCreateRequest(BaseModel):
    id: Optional[str] = None
    name: str
    age: int
    gender: Optional[str] = "Unspecified"
    history: Optional[str] = ""
    phone: Optional[str] = ""
    priority: Optional[str] = "Routine"

@app.get("/api/patients")
async def list_patients():
    return get_patients()

@app.post("/api/patients")
async def register_patient(payload: PatientCreateRequest):
    pat_id = payload.id.strip() if payload.id and payload.id.strip() else None
    if not pat_id:
        existing = get_patients()
        max_num = 100
        for p in existing:
            if p["id"].startswith("PT-"):
                try:
                    num = int(p["id"].split("-")[1])
                    if num > max_num:
                        max_num = num
                except ValueError:
                    pass
        pat_id = f"PT-{max_num + 1:05d}"
    
    try:
        new_patient = create_patient(
            patient_id=pat_id,
            name=payload.name.strip(),
            age=payload.age,
            gender=payload.gender or "Unspecified",
            history=payload.history or "",
            phone=payload.phone or "",
            priority=payload.priority or "Routine"
        )
        return {"success": True, "patient": new_patient}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to register patient: {str(e)}")

@app.get("/api/patients/{patient_id}/screenings")
async def list_patient_screenings(patient_id: str):
    return get_patient_screenings(patient_id)

@app.get("/api/patients/{patient_id}/trends")
async def get_patient_health_trends(patient_id: str):
    trends = get_patient_trends(patient_id)
    return trends

# -------------------------------------------------------------
# 4B. User Authentication & Registration (Neon PostgreSQL)
# -------------------------------------------------------------
class UserRegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: Optional[str] = "doctor"
    hospital: Optional[str] = "Occulus Eye Institute"
    license_id: Optional[str] = "LIC-MED-0000"
    department: Optional[str] = "Vitreoretinal Diagnostics"

class UserLoginRequest(BaseModel):
    email: str
    password: str

@app.post("/api/auth/register")
async def register_user_endpoint(payload: UserRegisterRequest):
    if not payload.name.strip() or not payload.email.strip() or len(payload.password) < 12:
        raise HTTPException(status_code=400, detail="Name, hospital email, and password are required.")
    
    clean_email = payload.email.strip().lower()
    existing = get_user_by_email(clean_email)
    if existing:
        raise HTTPException(status_code=400, detail="A clinician profile with this email already exists.")
    
    try:
        user = create_user(
            name=payload.name.strip(),
            email=clean_email,
            password_hash=hash_password(payload.password),
            role="doctor",  # Privileged roles must be provisioned by an administrator.
            hospital=payload.hospital or "Occulus Eye Institute",
            license_id=payload.license_id or "LIC-MED-0000",
            department=payload.department or "Vitreoretinal Diagnostics"
        )
        return {
            "success": True,
            "message": "Clinician registered successfully in Neon PostgreSQL.",
            "user": {
                "name": user.get("name", payload.name),
                "email": user.get("email", clean_email),
                "role": user.get("role", payload.role),
                "hospital": user.get("hospital", payload.hospital),
                "license_id": user.get("license_id", payload.license_id),
                "department": user.get("department", payload.department)
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error during registration: {str(e)}")

@app.post("/api/auth/login")
async def login_user_endpoint(payload: UserLoginRequest):
    clean_email = payload.email.strip().lower()
    user = get_user_by_email(clean_email)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid hospital email or password.")
    
    if not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid password for this clinician identity.")

    return {
        "success": True,
        "user": {
            "name": user["name"],
            "email": user["email"],
            "role": user.get("role", "doctor"),
            "hospital": user.get("hospital", "Occulus Eye Institute"),
            "license_id": user.get("license_id", "LIC-MED-0000"),
            "department": user.get("department", "Vitreoretinal Diagnostics")
        }
    }


# -------------------------------------------------------------
# 5. Dynamic Analytics Dashboard Route (Item 22)
# -------------------------------------------------------------
@app.get("/api/analytics")
async def get_analytics():
    return get_analytics_summary()

# -------------------------------------------------------------
# 5B. Hospital Workflow, Annotations & Review Endpoints
# -------------------------------------------------------------
class AnnotationCreateRequest(BaseModel):
    lesion_type: str
    lesion_label: str
    x_pct: float
    y_pct: float
    notes: Optional[str] = ""
    author: Optional[str] = "Dr. Shreya Deshmukh, MD"

class ReviewSignOffRequest(BaseModel):
    decision: Optional[str] = None
    review_decision: Optional[str] = None
    notes: Optional[str] = None
    review_notes: Optional[str] = None
    reviewer: Optional[str] = None
    reviewer_name: Optional[str] = None
    status: Optional[str] = "COMPLETED"
    annotations: Optional[List[Any]] = None

class AssignDoctorRequest(BaseModel):
    assigned_doctor: str
    priority: Optional[str] = "Routine"

class ReferralCreateRequest(BaseModel):
    screening_id: str
    patient_id: str
    patient_name: str
    referral_type: str
    department: str
    assigned_specialist: str
    scheduled_date: str
    urgency: Optional[str] = "Routine"
    notes: Optional[str] = ""

@app.post("/api/screenings/{screening_id}/annotations")
async def create_screening_annotation(screening_id: str, payload: AnnotationCreateRequest):
    ann = add_annotation(
        screening_id=screening_id,
        lesion_type=payload.lesion_type,
        lesion_label=payload.lesion_label,
        x_pct=payload.x_pct,
        y_pct=payload.y_pct,
        notes=payload.notes or "",
        author=payload.author or "Dr. Shreya Deshmukh, MD"
    )
    return {"success": True, "annotation": ann}

@app.get("/api/screenings/{screening_id}/annotations")
async def list_screening_annotations(screening_id: str):
    return get_annotations(screening_id)

@app.delete("/api/screenings/annotations/{annotation_id}")
async def remove_annotation(annotation_id: int):
    success = delete_annotation(annotation_id)
    return {"success": success}

@app.put("/api/screenings/{screening_id}/review")
async def review_screening(screening_id: str, payload: ReviewSignOffRequest):
    decision = payload.decision or payload.review_decision or "AGREED"
    notes = payload.notes or payload.review_notes or "Clinical examination confirmed."
    reviewer = payload.reviewer or payload.reviewer_name or "Dr. Shreya Deshmukh, MD"
    res = update_screening_review(
        screening_id=screening_id,
        review_decision=decision,
        review_notes=notes,
        reviewer_name=reviewer,
        status=payload.status or "COMPLETED"
    )
    return {
        "success": True,
        "review": res,
        "digital_signature_hash": res.get("digital_signature_hash")
    }

@app.put("/api/screenings/{screening_id}/assign")
async def assign_doctor_route(screening_id: str, payload: AssignDoctorRequest):
    res = assign_screening_doctor(
        screening_id=screening_id,
        assigned_doctor=payload.assigned_doctor,
        priority=payload.priority or "Routine"
    )
    return {"success": True, "assignment": res}

@app.post("/api/hospital/referrals")
async def schedule_referral(payload: ReferralCreateRequest):
    ref = create_referral(
        screening_id=payload.screening_id,
        patient_id=payload.patient_id,
        patient_name=payload.patient_name,
        referral_type=payload.referral_type,
        department=payload.department,
        assigned_specialist=payload.assigned_specialist,
        scheduled_date=payload.scheduled_date,
        urgency=payload.urgency or "Routine",
        notes=payload.notes or ""
    )
    return {"success": True, "referral": ref}

@app.get("/api/hospital/referrals")
async def list_referrals():
    return get_referrals()

@app.get("/api/hospital/operations")
async def hospital_operations_overview():
    return get_hospital_operations_summary()

# -------------------------------------------------------------
# 6. Locked AI Model Performance & Transparency Route
# -------------------------------------------------------------
@app.get("/api/model/performance")
async def get_model_performance():
    metrics_path = os.path.join(PROJECT_ROOT, "outputs", "metrics", "test_metrics.json")
    if os.path.exists(metrics_path):
        with open(metrics_path, "r", encoding="utf-8") as f:
            test_metrics = json.load(f)
    else:
        test_metrics = {}

    thresh_path = os.path.join(PROJECT_ROOT, "checkpoints", "thresholds.json")
    with open(thresh_path, "r", encoding="utf-8") as f:
        thresholds = json.load(f)

    return {
        "model_architecture": "ConvNeXt-Tiny",
        "pretraining": "ImageNet-1K",
        "task": "Multi-Label Retinal Disease Screening",
        "dataset": "ODIR-5K Curated Multi-Label Test Set",
        "test_support_total": 200,
        "held_out_metrics": test_metrics,
        "calibrated_thresholds": thresholds,
        "curves": {
            "roc_curves": "/outputs/curves/test_roc_curves.png",
            "pr_curves": "/outputs/curves/test_pr_curves.png",
            "loss_curve": "/outputs/curves/train_val_loss.png",
            "f1_curve": "/outputs/curves/macro_f1.png"
        },
        "confusion_matrices": {
            "Normal": "/outputs/confusion_matrices/cm_Normal.png",
            "Diabetes": "/outputs/confusion_matrices/cm_Diabetes.png",
            "Glaucoma": "/outputs/confusion_matrices/cm_Glaucoma.png",
            "Cataract": "/outputs/confusion_matrices/cm_Cataract.png",
            "AMD": "/outputs/confusion_matrices/cm_AMD.png",
            "Hypertension": "/outputs/confusion_matrices/cm_Hypertension.png"
        }
    }

# -------------------------------------------------------------
# 7. Static Asset & Frontend Mounts
# -------------------------------------------------------------
if os.path.exists(os.path.join(PROJECT_ROOT, "outputs")):
    app.mount("/outputs", StaticFiles(directory=os.path.join(PROJECT_ROOT, "outputs")), name="outputs")

if os.path.exists(os.path.join(PROJECT_ROOT, "frontend")):
    app.mount("/", StaticFiles(directory=os.path.join(PROJECT_ROOT, "frontend"), html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host=os.environ.get("OCCULUS_HOST", "127.0.0.1"), port=int(os.environ.get("OCCULUS_PORT", "8000")), reload=False)
