import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const BecomeAgentSchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			required: true,
			ref: "User",
		},
		amount: {
			type: Number,
			default: 0,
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
			trim: true,
		},
		dateOfBirth: {
			type: String,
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
		channel: {
			type: String,
			default: "",
		},
		accountPrivilege: {
			type: String,
			default: "",
		},
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("BecomeAgent", BecomeAgentSchema);
