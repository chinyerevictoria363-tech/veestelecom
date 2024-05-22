import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const NotificationSchema = new mongoose.Schema(
	{
		user: { type: ObjectId, ref: "User", index: true },
		recipients: {
			type: [
				{
					type: ObjectId,
					ref: "User",
				},
			],
		},
		message: { type: String, required: true },
		id: { type: String, default: "" },
		isRead: {
			type: [
				{
					type: ObjectId,
				},
			],
		},
		isDeliveredTo: {
			type: [
				{
					type: ObjectId,
				},
			],
		},
		isNotifiedTo: {
			type: [
				{
					type: ObjectId,
				},
			],
		},
		priority: { type: Boolean, default: false },
		type: { type: String, default: "notification" },
		title: { type: String, default: "notification" },
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth" },
		status: { type: String, default: "" },
		target: { type: String, default: "" },
		linkURL: {
			type: String,
			default: "",
		},
		image: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Notification", NotificationSchema);
