import express from "express";
import {
	fetchApikey,
	generateApikey,
} from "../Controllers/ApikeyController.js";
import { UserActive, UserAuth, UserNonApiAuth } from "../Middlewares/Auth.js";

let router = express.Router();

router
	.route("/")
	.post(UserAuth, UserActive, UserNonApiAuth, generateApikey)
	.get(UserAuth, UserActive, UserNonApiAuth, fetchApikey);

export default router;
