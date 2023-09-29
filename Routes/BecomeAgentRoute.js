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
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

let router = express.Router();

export const BecomeAgentPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "becomeagent",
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
		BecomeAgentPermission,
		[param("id", "Valid data plan id required").isMongoId()],
		approveBecomeAnAgentTopUser
	);

router
	.route("/:id/decline")
	.post(
		UserAuth,
		UserAdminAuth,
		UserNonApiAuth,
		BecomeAgentPermission,
		[param("id", "Valid data plan id required").isMongoId()],
		declineBecomeAnAgentTopUser
	);

export default router;
