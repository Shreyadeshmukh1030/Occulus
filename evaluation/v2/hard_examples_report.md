# OCCULUS V2 — Hard Examples & Failure Mode Analysis

## 1. Summary of Highest-Confidence Errors

Audited 169 total boundary and high-confidence error cases across the 6 retinal screening classes.

### Error Category Distribution:
- **A. Model error**: 93 cases (55.0%)
- **B. Ambiguous retinal appearance / Boundary case**: 32 cases (18.9%)
- **F. Multi-label conflict**: 26 cases (15.4%)
- **C. Potentially incorrect or incomplete label**: 9 cases (5.3%)
- **C. Potentially incorrect or subtle label**: 9 cases (5.3%)

## 2. Disease-by-Disease Hard Example Breakdown

### Normal
- **False Positives**: 20 audited. Top FP confidence: 0.9595
- **False Negatives**: 20 audited. Lowest FN probability: 0.2952
- **Primary FP Driver**: F. Multi-label conflict — *Model predicted Normal despite co-existing disease ground truth*
- **Primary FN Driver**: B. Ambiguous retinal appearance / Boundary case — *Sub-threshold detection of genuine disease pattern*

### Diabetes
- **False Positives**: 20 audited. Top FP confidence: 0.9683
- **False Negatives**: 20 audited. Lowest FN probability: 0.1673
- **Primary FP Driver**: A. Model error — *Extremely high disease probability in unannotated case; possible missing label in ODIR*
- **Primary FN Driver**: A. Model error — *Very low probability despite positive label; likely subtle focal lesion or label noise*

### Glaucoma
- **False Positives**: 9 audited. Top FP confidence: 0.8667
- **False Negatives**: 20 audited. Lowest FN probability: 0.0864
- **Primary FP Driver**: A. Model error — *Extremely high disease probability in unannotated case; possible missing label in ODIR*
- **Primary FN Driver**: A. Model error — *Very low probability despite positive label; likely subtle focal lesion or label noise*

### Cataract
- **False Positives**: 0 audited. Top FP confidence: N/A
- **False Negatives**: 7 audited. Lowest FN probability: 0.1613
- **Primary FN Driver**: A. Model error — *Very low probability despite positive label; likely subtle focal lesion or label noise*

### AMD
- **False Positives**: 20 audited. Top FP confidence: 0.9467
- **False Negatives**: 7 audited. Lowest FN probability: 0.1132
- **Primary FP Driver**: A. Model error — *Extremely high disease probability in unannotated case; possible missing label in ODIR*
- **Primary FN Driver**: B. Ambiguous retinal appearance / Boundary case — *Very low probability despite positive label; likely subtle focal lesion or label noise*

### Hypertension
- **False Positives**: 14 audited. Top FP confidence: 0.7275
- **False Negatives**: 12 audited. Lowest FN probability: 0.0724
- **Primary FP Driver**: A. Model error — *Arteriosclerotic changes and diabetic microangiopathy share arteriolar narrowing patterns*
- **Primary FN Driver**: A. Model error — *Very low probability despite positive label; likely subtle focal lesion or label noise*

