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
			index: true,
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
		priority: { type: Boolean, default: false, index: true },
		type: { type: String, default: "notification", index: true },
		title: { type: String, default: "notification", index: true },
		domain: { type: String, default: "live", index: true },
		channel: { type: String, default: "auth", index: true },
		status: { type: String, default: "", index: true },
		target: { type: String, default: "", index: true },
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
