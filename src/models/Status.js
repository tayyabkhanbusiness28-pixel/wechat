import mongoose from "mongoose";

const viewerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    viewedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const statusSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["text", "image", "video"], required: true },
    text: { type: String, default: "", maxlength: 500 },
    backgroundColor: { type: String, default: "#7C3AED" },
    mediaUrl: { type: String, default: "" },
    publicId: { type: String, default: "" },
    caption: { type: String, default: "", maxlength: 200 },
    privacy: { type: String, enum: ["contacts", "everyone", "selected", "except"], default: "contacts" },
    allowedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    excludedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    viewers: [viewerSchema],
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

statusSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.Status || mongoose.model("Status", statusSchema);
