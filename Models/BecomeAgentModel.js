import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema;

const BecomeAgentSchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			required: true,
			ref: "User",
		},
		businessName: {
			type: String,
			required: true,
			trim: true,
		},
		stateOfResidence: {
			type: String,
			required: true,
			trim: true,
		},
		ninNumber: {
			type: String,
			required: true,
			trim: true,
		},
		dateOfBirth: {
			type: String,
			required: true,
			trim: true,
		},
		privilege: {
			type: String,
			required: true,
			trim: true,
		},
		reason: {
			type: String,
			trim: true,
		},
		websiteURL: {
			type: String,
			trim: true,
		},
		status: {
			type: Boolean,
			default: false,
		},
		statusText: {
			type: String,
			default: "pending",
		},
	},
	{ timestamps: true }
);

export default mongoose.model("BecomeAgent", BecomeAgentSchema);
