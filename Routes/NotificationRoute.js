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
} from "../Controllers/NotificationController.js";
import { UserActive, UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";

const router = express.Router();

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

export default router;
