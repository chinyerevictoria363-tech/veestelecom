import mongoose from "mongoose";
import slug from "mongoose-slug-updater";

mongoose.plugin(slug);
const { ObjectId } = mongoose.Schema;

const WalletSchema = new mongoose.Schema(
	{
		slug: {
			type: String,
			unique: true,
			slugPaddingSize: 7,
			slug: ["wallet_id", "available_amount"],
		},
		wallet_id: {
			type: String,
			required: true,
			trim: true,
			unique: true,
		},
		user: {
			type: ObjectId,
			ref: "User",
			unique: true,
		},
		bonus: {
			type: Number,
			default: 0,
		},
		commission: {
			type: Number,
			default: 0,
		},
		available: {
			type: Number,
			default: 0,
		},
		pending_deficit: {
			type: Number,
			default: 0,
		},
		pending_reason: {
			type: String,
			default: "",
		},
		referral: {
			type: Number,
			default: 0,
		},
		test_bonus: {
			type: Number,
			default: 0,
		},
		test_commission: {
			type: Number,
			default: 0,
		},
		test_available: {
			type: Number,
			default: 0,
		},
		test_referral: {
			type: Number,
			default: 0,
		},
		statusText: { type: String, default: "active", trim: true },
		status: { type: Boolean, default: true },
		wallet_pin: { type: String },
		privilege: { type: String },
		wallet_pin_date: { type: Date },
		wallet_pin_date_disabled: { type: Date },
		monnifyAccount: { type: Object },
		budpayAccount: { type: Object },
		payvesselAccount: { type: Object },
		paymentpointAccount: { type: Object },
		billstackAccount: { type: Object },
		palmpayAccount: { type: Object },
		cgBalance: [{ type: ObjectId, ref: "CgBalance", autopopulate: true }],
	},
	{ timestamps: true }
);

export default mongoose.model("Wallet", WalletSchema);
