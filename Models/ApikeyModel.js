import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema;

const ApiKeySchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			required: true,
			ref: "User",
			unique: true,
		},
		test_key: {
			type: String,
			required: true,
			unique: true,
			trim: true,
		},
		live_key: {
			type: String,
			required: true,
			unique: true,
			trim: true,
		},
		webhook: { type: String },
	},
	{ timestamps: true }
);

export default mongoose.model("ApiKey", ApiKeySchema);
