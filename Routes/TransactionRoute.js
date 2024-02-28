import express from "express";
import { body, query, check } from "express-validator";
import {
	addUserTransaction,
	deleteMultipleTransaction,
	deleteTransaction,
	failedMultipleTransaction,
	failTransaction,
	findTransactionsStat,
	getDataTransactions,
	getDataTransactionsStat,
	getTransactions,
	getTransactionsStat,
	manageClubKonnectCallback,
	successMultipleTransaction,
	successTransaction,
} from "../Controllers/TransactionController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import PermissionModel from "../Models/PermissionModel.js";
import { VtpassWebhookUpdate } from "../Controllers/DataController.js";
let router = express.Router();

export const DeleteTransPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "deletetransaction",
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

export const MarkAsFailSuccessPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "failsuccesstransaction",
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
	.get(
		UserAuth,
		UserNonApiAuth,
		[query("type", "Transaction type is required").notEmpty()],
		getTransactions
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[body("id", "Transaction id(s) is required").isArray()],
		deleteMultipleTransaction
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[
			check("user", "User id(s) is required").isMongoId(),
			check("category", "Transaction category is required").notEmpty(),
		],
		addUserTransaction
	);

router
	.route("/mark-delete")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DeleteTransPermission,
		[body("id", "Transaction id(s) is required").isArray()],
		deleteMultipleTransaction
	);

router
	.route("/mark-success")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		MarkAsFailSuccessPermission,
		[body("id", "Transaction id(s) is required").isArray()],
		successMultipleTransaction
	);

router
	.route("/mark-fail")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		MarkAsFailSuccessPermission,
		[body("id", "Transaction id(s) is required").isArray()],
		failedMultipleTransaction
	);

router
	.route("/data")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getDataTransactions)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getDataTransactionsStat
	);

router
	.route("/manage-transactions")
	.get(UserAuth, UserNonApiAuth, UserAdminAuth, getTransactionsStat)
	.post(UserAuth, UserNonApiAuth, UserAdminAuth, findTransactionsStat);

router.route("/manage-clubkonnect-webhook").get(manageClubKonnectCallback);

router.route("/manage-vtpass-webhook").post(VtpassWebhookUpdate);

router
	.route("/:id")
	.put(UserAuth, UserActive, UserNonApiAuth, deleteTransaction);

router
	.route("/:id/mark-delete")
	.put(
		UserAuth,
		UserAdminAuth,
		UserActive,
		UserNonApiAuth,
		DeleteTransPermission,
		deleteTransaction
	);

router
	.route("/:id/mark-success")
	.put(
		UserAuth,
		UserAdminAuth,
		UserActive,
		MarkAsFailSuccessPermission,
		UserNonApiAuth,
		successTransaction
	);

router
	.route("/:id/mark-fail")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		MarkAsFailSuccessPermission,
		failTransaction
	);

export default router;
