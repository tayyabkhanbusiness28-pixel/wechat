import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import User from "@/models/User";
import BlockedUser from "@/models/BlockedUser";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const contactsOnly = searchParams.get("contacts") === "true";

    const blocks = await BlockedUser.find({
      $or: [{ blocker: me._id }, { blocked: me._id }],
    }).lean();
    const blockedIds = new Set(
      blocks.map((b) =>
        String(b.blocker) === String(me._id) ? String(b.blocked) : String(b.blocker)
      )
    );

    const filter = { _id: { $ne: me._id } };
    if (contactsOnly) {
      filter._id = { $in: me.contacts || [] };
    }
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { username: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
      ];
    }

    const users = await User.find(filter)
      .select("name username email avatar bio status lastSeen privacy contacts")
      .limit(40)
      .lean();

    const filtered = users
      .filter((u) => !blockedIds.has(String(u._id)))
      .map((u) => {
        const isContact = (u.contacts || []).some((id) => String(id) === String(me._id));
        const showLastSeen =
          u.privacy?.lastSeen === "everyone" ||
          (u.privacy?.lastSeen === "contacts" && isContact);
        const showAvatar =
          u.privacy?.profilePhoto === "everyone" ||
          (u.privacy?.profilePhoto === "contacts" && isContact);
        const showBio =
          u.privacy?.about === "everyone" ||
          (u.privacy?.about === "contacts" && isContact);

        return {
          _id: u._id,
          name: u.name,
          username: u.username,
          avatar: showAvatar ? u.avatar : "",
          bio: showBio ? u.bio : "",
          status: showLastSeen ? u.status : "offline",
          lastSeen: showLastSeen ? u.lastSeen : null,
          isContact: (me.contacts || []).some((id) => String(id) === String(u._id)),
        };
      });

    return NextResponse.json({ users: filtered });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to fetch users" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { userId, action = "add" } = await req.json();
    if (!userId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

    await connectDB();
    if (action === "remove") {
      await User.findByIdAndUpdate(me._id, { $pull: { contacts: userId } });
    } else {
      await User.findByIdAndUpdate(me._id, { $addToSet: { contacts: userId } });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Contact update failed" }, { status: 500 });
  }
}
