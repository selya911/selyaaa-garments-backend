import crypto from 'crypto';

const getCloudinaryConfig = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret };
};

const buildSignature = (params, apiSecret) => {
  const sorted = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
};

export const uploadImageToCloudinary = async ({ buffer, folder = 'selyaa/products', publicId }) => {
  const config = getCloudinaryConfig();

  if (!config) {
    const error = new Error('Cloudinary is not configured on the server');
    error.statusCode = 503;
    throw error;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const uploadParams = {
    folder,
    public_id: publicId,
    timestamp,
  };

  const signature = buildSignature(uploadParams, config.apiSecret);
  const formData = new FormData();

  formData.append('file', new Blob([buffer]), 'product-image');
  formData.append('api_key', config.apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('folder', folder);
  if (publicId) {
    formData.append('public_id', publicId);
  }
  formData.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  const payload = await response.json();

  if (!response.ok) {
    const error = new Error(payload?.error?.message || 'Failed to upload image to Cloudinary');
    error.statusCode = response.status;
    throw error;
  }

  return {
    imageUrl: payload.secure_url,
    imagePublicId: payload.public_id,
  };
};

export const deleteImageFromCloudinary = async (publicId) => {
  if (!publicId) {
    return;
  }

  const config = getCloudinaryConfig();
  if (!config) {
    return;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const destroyParams = {
    public_id: publicId,
    timestamp,
  };
  const signature = buildSignature(destroyParams, config.apiSecret);
  const formData = new FormData();

  formData.append('public_id', publicId);
  formData.append('api_key', config.apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const error = new Error(payload?.error?.message || 'Failed to delete image from Cloudinary');
    error.statusCode = response.status;
    throw error;
  }
};
