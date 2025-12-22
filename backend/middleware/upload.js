const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { cloudinary, useCloudinary } = require("../config/cloudinary");
const { CloudinaryStorage } = require("multer-storage-cloudinary");

// Ensure uploads directory exists for local storage
const uploadsDir = path.join(__dirname, "..", "uploads");
const profilePicturesDir = path.join(uploadsDir, "profile-pictures");
const attachmentsDir = path.join(uploadsDir, "attachments");

[uploadsDir, profilePicturesDir, attachmentsDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// File filter for images
const imageFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase()
  );
  const mimetype = allowedTypes.test(file.mimetype);

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error("Only image files (JPEG, PNG, GIF, WebP) are allowed"), false);
  }
};

// File filter for attachments
const attachmentFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp|pdf|doc|docx|txt|zip/;
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase()
  );

  if (extname) {
    cb(null, true);
  } else {
    cb(new Error("File type not allowed"), false);
  }
};

// Local storage configuration
const localProfileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, profilePicturesDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(
      null,
      `profile-${req.user._id}-${uniqueSuffix}${path.extname(
        file.originalname
      )}`
    );
  },
});

const localAttachmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, attachmentsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `attachment-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

// Cloudinary storage configuration
let cloudinaryProfileStorage, cloudinaryAttachmentStorage;

if (useCloudinary) {
  cloudinaryProfileStorage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: "mindmesh/profile-pictures",
      allowed_formats: ["jpg", "jpeg", "png", "gif", "webp"],
      transformation: [
        { width: 500, height: 500, crop: "fill", gravity: "face" },
      ],
    },
  });

  cloudinaryAttachmentStorage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: "mindmesh/attachments",
      resource_type: "auto",
    },
  });
}

// Create multer instances
const uploadProfilePicture = multer({
  storage: useCloudinary ? cloudinaryProfileStorage : localProfileStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: imageFilter,
}).single("profilePicture");

const uploadAttachment = multer({
  storage: useCloudinary ? cloudinaryAttachmentStorage : localAttachmentStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: attachmentFilter,
}).single("file");

// Middleware wrapper for profile picture upload
const handleProfilePictureUpload = (req, res, next) => {
  uploadProfilePicture(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          error: "File size cannot exceed 5MB",
          statusCode: 400,
        });
      }
      return res.status(400).json({
        success: false,
        error: err.message,
        statusCode: 400,
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        error: err.message,
        statusCode: 400,
      });
    }
    next();
  });
};

// Middleware wrapper for attachment upload
const handleAttachmentUpload = (req, res, next) => {
  uploadAttachment(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          error: "File size cannot exceed 10MB",
          statusCode: 400,
        });
      }
      return res.status(400).json({
        success: false,
        error: err.message,
        statusCode: 400,
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        error: err.message,
        statusCode: 400,
      });
    }
    next();
  });
};

// Get file URL based on storage type
const getFileUrl = (file) => {
  if (useCloudinary) {
    return file.path; // Cloudinary returns the full URL in path
  }
  // For local storage, construct the URL
  return `/uploads/${file.destination.split("uploads")[1]}/${
    file.filename
  }`.replace(/\\/g, "/");
};

// Delete file helper
const deleteFile = async (filePath) => {
  if (!filePath) return;

  try {
    if (useCloudinary && filePath.includes("cloudinary")) {
      // Extract public ID from Cloudinary URL
      const urlParts = filePath.split("/");
      const filename = urlParts[urlParts.length - 1];
      const folder = urlParts[urlParts.length - 2];
      const publicId = `${folder}/${filename.split(".")[0]}`;
      await cloudinary.uploader.destroy(publicId);
    } else {
      // Local file deletion
      const fullPath = path.join(__dirname, "..", filePath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
  } catch (error) {
    console.error("Error deleting file:", error);
  }
};

module.exports = {
  handleProfilePictureUpload,
  handleAttachmentUpload,
  getFileUrl,
  deleteFile,
};
