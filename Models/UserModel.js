import mongoose from "mongoose";
import slug from "mongoose-slug-updater";
import autopopulate from "mongoose-autopopulate";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
mongoose.plugin(autopopulate);
mongoose.plugin(slug);
const { ObjectId } = mongoose.Schema;

const UserSchema = new mongoose.Schema(
	{
		slug: {
			type: String,
			unique: true,
			slugPaddingSize: 7,
			slug: ["lastName", "firstName"],
		},
		firstName: {
			type: String,
			required: true,
			trim: true,
			index: true,
		},
		lastName: {
			type: String,
			required: true,
			trim: true,
			index: true,
		},
		email: {
			unique: true,
			type: String,
			required: true,
			trim: true,
		},
		telephone: {
			type: String,
			required: true,
			trim: true,
			unique: true,
		},
		referralCode: {
			type: String,
			required: true,
			trim: true,
			unique: true,
		},
		password: {
			type: String,
			required: true,
		},
		isEmailVerified: {
			type: Boolean,
			default: false,
		},
		isToReset: {
			type: Boolean,
			default: false,
		},
		lastVisited: {
			type: Date,
			default: Date.now(),
		},
		token: {
			type: String,
			index: true,
		},
		avatar: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
		wallet: {
			type: ObjectId,
			ref: "Wallet",
		},
		privilege: {
			type: String,
			default: "user",
			index: true,
		},
		role: {
			type: String,
		},
		isAdmin: { type: Boolean, default: false, index: true },
		gender: {
			type: String,
		},
		isVerified: { type: Boolean, default: false },
		bio: { type: String, default: "", trim: true },
		case: { type: String, default: "otp", trim: true },
		statusText: { type: String, default: "pending", trim: true, index: true },
		status: {
			type: Boolean,
			default: false,
			index: true,
		},
		ninNumber: {
			type: String,
			trim: true,
			index: true,
		},
		bvnNumber: {
			type: String,
			trim: true,
			index: true,
		},
		is2FAEnabled: {
			type: String,
			default: "disable",
			index: true,
		},
		is2FASecret: {
			type: String,
		},
		is2FAType: {
			type: String,
		},
		channel: { type: String },
	},
	{ timestamps: true }
);

export default mongoose.model("User", UserSchema);
