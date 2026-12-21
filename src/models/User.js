import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 32 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatar: { type: String, default: "" },
    bio: { type: String, default: "Hey there! I am using ChatWave.", maxlength: 160 },
    phone: { type: String, default: "", maxlength: 24 },
    isVerified: { type: Boolean, default: false },
    verificationToken: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    resetToken: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    status: { type: String, enum: ["online", "offline", "away"], default: "offline" },
    lastSeen: { type: Date, default: Date.now },
    privacy: {
      lastSeen: { type: String, enum: ["everyone", "contacts", "nobody"], default: "everyone" },
      profilePhoto: { type: String, enum: ["everyone", "contacts", "nobody"], default: "everyone" },
      about: { type: String, enum: ["everyone", "contacts", "nobody"], default: "everyone" },
      readReceipts: { type: Boolean, default: true },
      groupAddPermission: { type: String, enum: ["everyone", "contacts", "nobody"], default: "everyone" },
    },
    settings: {
      theme: { type: String, enum: ["light", "dark", "system"], default: "system" },
      notifications: { type: Boolean, default: true },
      soundEnabled: { type: Boolean, default: true },
      enterToSend: { type: Boolean, default: true },
    },
    contacts: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

userSchema.index({ name: "text", username: "text", email: "text" });
userSchema.index({ status: 1, lastSeen: -1 });

export default mongoose.models.User || mongoose.model("User", userSchema);
