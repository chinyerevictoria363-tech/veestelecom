import mongoose from "mongoose";

const JwtTokenSchema = new mongoose.Schema(
	{
		user: {
			type: String,
			required: true,
			index: true,
		},
		token: {
			type: String,
			required: true,
		},
		refreshToken: {
			type: String,
		},
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth", index: true },
		deviceProperties: { type: Object, default: null },
	},
	{ timestamps: true }
);

export default mongoose.model("JwtToken", JwtTokenSchema);
