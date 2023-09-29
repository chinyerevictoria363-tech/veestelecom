import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const PermissionSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			trim: true,
			required: true,
		},
		slug: {
			type: String,
			unique: true,
			required: true,
		},
		user: [{ type: ObjectId, ref: "User" }],
	},
	{ timestamps: true }
);

export default mongoose.model("Permission", PermissionSchema);
