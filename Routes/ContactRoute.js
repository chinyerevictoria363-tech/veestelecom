import express from "express";
import { check } from "express-validator";

import {
	createMessage,
	getAllMessages,
} from "../Controllers/ContactController.js";
import { UserAdminAuth, UserAuth, UserNonApiAuth } from "../Middlewares/Auth.js";

const router = express.Router();

router
	.route("/")
	.get(UserAuth, UserNonApiAuth, UserAdminAuth, getAllMessages)
	.post(
		[
			check("fullname", "Fullname is required").notEmpty(),
			check("email", "Valid email is required").isEmail(),
			check("message", "Message is required").notEmpty(),
		],
		createMessage
	);

export default router;
