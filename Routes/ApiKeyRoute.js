import express from "express";
import {
	addWebookApikey,
	fetchApikey,
	generateApikey,
	removeWebookApikey,
} from "../Controllers/ApikeyController.js";
import { UserActive, UserAuth, UserNonApiAuth } from "../Middlewares/Auth.js";
import { check } from "express-validator";

let router = express.Router();

router
	.route("/")
	.post(UserAuth, UserActive, UserNonApiAuth, generateApikey)
	.get(UserAuth, UserActive, UserNonApiAuth, fetchApikey);

router
	.route("/webhook")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[check("webhook", "Valid webhook url is required").isURL()],
		addWebookApikey
	)
	.put(UserAuth, UserActive, UserNonApiAuth, removeWebookApikey);


export default router;
