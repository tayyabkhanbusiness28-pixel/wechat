import mongoose from "mongoose";

const callSchema = new mongoose.Schema(
  {
    caller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", default: null },
    type: { type: String, enum: ["audio", "video"], required: true },
    isGroup: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["ringing", "ongoing", "completed", "missed", "rejected", "failed"],
      default: "ringing",
    },
    startedAt: { type: Date, default: Date.now },
    answeredAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    durationSeconds: { type: Number, default: 0 },
  },
  { timestamps: true }
);

callSchema.index({ participants: 1, createdAt: -1 });

export default mongoose.models.Call || mongoose.model("Call", callSchema);
