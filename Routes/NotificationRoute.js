import express from "express";
import { check, param, query } from "express-validator";
import {
	createNotify,
	createNotifyUser,
	deleteNotifications,
	deleteNotificationsForMe,
	getAdminNotifications,
	getAllNotifications,
	getUserNotificationAdmin,
	markAllAsReadForMe,
	markAsNotified,
	markAsRead,
	updateNotificationStatus,
} from "../Controllers/NotificationController.js";
import { UserActive, UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

const router = express.Router();

export const NotificationPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "notificationdetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router
	.route("/")
	.get(UserAuth, getAllNotifications)
	.post(
		UserAuth,
		[check("message", "Notification message required").notEmpty()],
		createNotifyUser
	)
	.put(UserAuth, markAllAsReadForMe);

router.put("/remove-for-me", UserAuth, deleteNotificationsForMe);

router
	.route("/manage-notifications")
	.get(UserAuth, getAdminNotifications)
	.post(
		UserAuth,
		UserActive,
		UserAdminAuth,
		NotificationPermission,
		[check("message", "Notification message required").notEmpty()],
		createNotify
	);

router
	.route("/:id")
	.patch(
		UserAuth,
		param("id", "Valid notification _id is required").isMongoId(),
		markAsRead
	)
	.put(
		UserAuth,
		param("id", "Valid notification _id is required").isMongoId(),
		markAsNotified
	)
	.delete(
		UserAuth,
		param("id", "Valid notification _id is required").isMongoId(),
		deleteNotifications
	)
	.get(
		UserAuth,
		UserAdminAuth,
		param("id", "Valid notification _id is required").isMongoId(),
		getUserNotificationAdmin
	);

router
	.route("/manage-notifications/:id")
	.put(
		UserAuth,
		UserAdminAuth,
		[
			param("id", "Valid notification _id is required").isMongoId(),
			query("status", "Notification status is required").notEmpty(),
		],
		updateNotificationStatus
	);

export default router;
