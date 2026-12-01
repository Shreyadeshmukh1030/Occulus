import os
import shutil
import pandas as pd

def export_curated_splits():
    base_dir = "data/curated_splits"
    metadata_dir = "data/metadata"
    
    splits = ["train", "val", "test"]
    
    total_copied = 0
    
    for split in splits:
        csv_path = os.path.join(metadata_dir, f"{split}.csv")
        if not os.path.exists(csv_path):
            print(f"Skipping {split}: {csv_path} not found")
            continue
            
        df = pd.read_csv(csv_path)
        split_dir = os.path.join(base_dir, split)
        os.makedirs(split_dir, exist_ok=True)
        
        print(f"Exporting {len(df)} images for {split} split...")
        
        for idx, row in df.iterrows():
            src_path = row["image_path"]
            # Primary label for subfolder categorization (or flat)
            # Labels: N, D, G, C, A, H
            label_names = []
            for col, name in [("N", "normal"), ("D", "diabetes"), ("G", "glaucoma"), 
                              ("C", "cataract"), ("A", "amd"), ("H", "hypertension")]:
                if row[col] == 1:
                    label_names.append(name)
            
            primary_label = label_names[0] if label_names else "unlabeled"
            dest_folder = os.path.join(split_dir, primary_label)
            os.makedirs(dest_folder, exist_ok=True)
            
            # Destination filename with ID
            dest_filename = f"{row['image_id']}_{os.path.basename(src_path)}"
            dest_path = os.path.join(dest_folder, dest_filename)
            
            if os.path.exists(src_path) and not os.path.exists(dest_path):
                shutil.copy2(src_path, dest_path)
                total_copied += 1
                
    print(f"\nSuccessfully exported {total_copied} curated images into: {os.path.abspath(base_dir)}")

if __name__ == "__main__":
    export_curated_splits()
