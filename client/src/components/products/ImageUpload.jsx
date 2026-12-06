import { useState } from "react";
import { useAuth } from "react-oidc-context";

function ImageUpload({ imageKeys, setImageKeys }) {
  const auth = useAuth();

  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");

  const imageUploadEndpoint = "http://localhost:8000/storage/images";
  const uploadMethod = "POST";
  const uploadBucketName = import.meta.env.VITE_UPLOAD_BUCKET_NAME;

  async function handleImageUpload() {
    if (!file) {
      setMessage("Please select an image first.");
      return;
    }

    const accessToken = auth.user?.access_token;

    if (!accessToken) {
      setMessage("You are not authenticated. Please log in again.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("bucket_name", uploadBucketName);

    // upload images to S3
    try {
      const resp = await fetch(imageUploadEndpoint, {
        method: uploadMethod,
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });

      if (!resp.ok) {
        const errorData = await resp.json().catch(() => null);
        throw new Error(errorData?.detail || "Image upload failed.");
      }

      const data = await resp.json();
      setMessage(`Upload successful! Image key: ${data.image_key}`);
      setImageKeys((prevKeys) => [...prevKeys, data.image_key]);
    } catch (error) {
      console.error("Image upload error:", error);
      setMessage(`Error: ${error.message}`);
      return;
    }
  }

  return (
    <div>
      <label className="product-label">Product Images</label>

      <div className="image-upload-area">
        <label className="upload-action-button choose-file-button">
          Choose File
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setFile(event.target.files[0] || null)}
          />
        </label>

        {file && <p className="selected-file">{file.name}</p>}

        <button
          type="button"
          className="upload-action-button image-upload-button"
          onClick={handleImageUpload}
          disabled={!file}
        >
          Upload Image
        </button>
      </div>
    </div>
  );
}

export default ImageUpload;
