import express from "express";
import { check, param } from "express-validator";
import {
	approveBecomeAnAgentTopUser,
	becomeAnAgentTopUser,
	declineBecomeAnAgentTopUser,
	getBecomeAnAgentTopUser,
} from "../Controllers/BecomeAgentController.js";
import {
	UserAdminAuth,
	UserNonAdminAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";

let router = express.Router();

router
	.route("/")
	.get(UserAuth, UserAdminAuth, UserNonApiAuth, getBecomeAnAgentTopUser)
	.post(
		UserAuth,
		UserNonAdminAuth,
		UserNonApiAuth,
		[
			check("businessName", "Business name required").notEmpty(),
			check("stateOfResidence", "State of residence required").notEmpty(),
			check("privilege", "Privilege is required").notEmpty(),
			// check("ninNumber", "NIN required").notEmpty(),
		],
		becomeAnAgentTopUser
	);

router
	.route("/:id/approve")
	.post(
		UserAuth,
		UserAdminAuth,
		UserNonApiAuth,
		[param("id", "Valid data plan id required").isMongoId()],
		approveBecomeAnAgentTopUser
	);

router
	.route("/:id/decline")
	.post(
		UserAuth,
		UserAdminAuth,
		UserNonApiAuth,
		[param("id", "Valid data plan id required").isMongoId()],
		declineBecomeAnAgentTopUser
	);

export default router;
