import os
import glob
import json
import hashlib
import pandas as pd
import numpy as np

def run_dataset_audit():
    print("=" * 80)
    print("OCCULUS / RETINAAWARE — COMPREHENSIVE DATASET & LABEL AUDIT")
    print("=" * 80)
    
    # 1. Audit Raw Dataset Folders
    data_dir = "datasets"
    categories = sorted([d for d in os.listdir(data_dir) if os.path.isdir(os.path.join(data_dir, d))])
    
    raw_images = []
    hash_to_files = {}
    
    for cat in categories:
        files = glob.glob(os.path.join(data_dir, cat, "*.png")) + glob.glob(os.path.join(data_dir, cat, "*.jpg"))
        for f in files:
            with open(f, "rb") as fp:
                h = hashlib.sha256(fp.read()).hexdigest()
            raw_images.append({
                "category": cat,
                "path": f.replace("\\", "/"),
                "hash": h
            })
            if h not in hash_to_files:
                hash_to_files[h] = []
            hash_to_files[h].append((cat, f))
            
    raw_df = pd.DataFrame(raw_images)
    total_raw = len(raw_df)
    unique_hashes = len(hash_to_files)
    
    cross_cat_duplicates = []
    for h, files in hash_to_files.items():
        cats = set([c for c, _ in files])
        if len(cats) > 1:
            cross_cat_duplicates.append(files)
            
    print(f"Total Raw Images in datasets/: {total_raw}")
    print(f"Total Unique SHA-256 Hashes: {unique_hashes}")
    print(f"Cross-Category Duplicate Hashes: {len(cross_cat_duplicates)}")
    
    # 2. Audit Curated Splits (Train, Val, Test)
    metadata_dir = "data/metadata"
    train_df = pd.read_csv(os.path.join(metadata_dir, "train.csv"))
    val_df = pd.read_csv(os.path.join(metadata_dir, "val.csv"))
    test_df = pd.read_csv(os.path.join(metadata_dir, "test.csv"))
    
    train_df["split"] = "train"
    val_df["split"] = "val"
    test_df["split"] = "test"
    
    all_curated = pd.concat([train_df, val_df, test_df], ignore_index=True)
    
    # Patient Leakage Verification
    train_patients = set(train_df["patient_id"])
    val_patients = set(val_df["patient_id"])
    test_patients = set(test_df["patient_id"])
    
    leakage_train_val = train_patients.intersection(val_patients)
    leakage_train_test = train_patients.intersection(test_patients)
    leakage_val_test = val_patients.intersection(test_patients)
    
    print("\n--- PATIENT LEAKAGE VERIFICATION ---")
    print(f"Train Patients: {len(train_patients)}")
    print(f"Val Patients:   {len(val_patients)}")
    print(f"Test Patients:  {len(test_patients)}")
    print(f"Train-Val Leakage:   {len(leakage_train_val)} (Expected: 0)")
    print(f"Train-Test Leakage:  {len(leakage_train_test)} (Expected: 0)")
    print(f"Val-Test Leakage:    {len(leakage_val_test)} (Expected: 0)")
    
    assert len(leakage_train_val) == 0, "Patient leakage between train and val!"
    assert len(leakage_train_test) == 0, "Patient leakage between train and test!"
    assert len(leakage_val_test) == 0, "Patient leakage between val and test!"
    
    # 3. Label & Normal Class Verification
    target_classes = ["N", "D", "G", "C", "A", "H"]
    class_names = ["Normal", "Diabetes", "Glaucoma", "Cataract", "AMD", "Hypertension"]
    
    # Check Normal mutual exclusivity
    normal_conflicts = all_curated[(all_curated["N"] == 1) & (all_curated[["D", "G", "C", "A", "H"]].sum(axis=1) > 0)]
    print(f"\nNormal Label Mutual Exclusivity Violations: {len(normal_conflicts)} (Expected: 0)")
    assert len(normal_conflicts) == 0, "Normal is conflicting with disease labels!"
    
    # Label Distribution Across Splits
    dist_data = []
    for split_name, df_s in [("Train", train_df), ("Val", val_df), ("Test", test_df), ("Total", all_curated)]:
        row = {"Split": split_name, "Total_Samples": len(df_s)}
        for c in target_classes:
            row[c] = int(df_s[c].sum())
        dist_data.append(row)
    dist_df = pd.DataFrame(dist_data)
    dist_df.to_csv("reports/label_distribution.csv", index=False)
    print("\n--- LABEL DISTRIBUTION ACROSS SPLITS ---")
    print(dist_df.to_string(index=False))
    
    # 4. Label Co-occurrence Matrix
    cooc_matrix = np.zeros((len(target_classes), len(target_classes)), dtype=int)
    for idx, row in all_curated.iterrows():
        vec = row[target_classes].values.astype(int)
        for i in range(len(target_classes)):
            for j in range(len(target_classes)):
                if vec[i] == 1 and vec[j] == 1:
                    cooc_matrix[i, j] += 1
                    
    cooc_df = pd.DataFrame(cooc_matrix, index=target_classes, columns=target_classes)
    cooc_df.to_csv("reports/label_cooccurrence.csv")
    print("\n--- LABEL CO-OCCURRENCE MATRIX ---")
    print(cooc_df.to_string())
    
    # 5. Save Split Manifest
    manifest_cols = ["patient_id", "image_id", "eye_side", "split", "N", "D", "G", "C", "A", "H", "image_path"]
    all_curated[manifest_cols].to_csv("data/split_manifest.csv", index=False)
    print(f"\nSaved split manifest to: data/split_manifest.csv ({len(all_curated)} samples)")
    
    # 6. Save Dataset Audit JSON
    audit_results = {
        "total_raw_images": total_raw,
        "categories_present": categories,
        "unique_sha256_hashes": unique_hashes,
        "cross_category_duplicates": len(cross_cat_duplicates),
        "total_curated_samples": len(all_curated),
        "splits": {
            "train": len(train_df),
            "val": len(val_df),
            "test": len(test_df)
        },
        "patient_leakage_prevented": True,
        "normal_exclusivity_verified": True,
        "label_counts": {c: int(all_curated[c].sum()) for c in target_classes}
    }
    with open("reports/dataset_audit.json", "w") as fp:
        json.dump(audit_results, fp, indent=2)
    print("Saved dataset audit report to: reports/dataset_audit.json")
    print("=" * 80)

if __name__ == "__main__":
    run_dataset_audit()
