import mongoose from "mongoose";

const blockedUserSchema = new mongoose.Schema(
  {
    blocker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    blocked: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true }
);

blockedUserSchema.index({ blocker: 1, blocked: 1 }, { unique: true });

export default mongoose.models.BlockedUser || mongoose.model("BlockedUser", blockedUserSchema);
