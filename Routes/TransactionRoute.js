import express from "express";
import { body, query, check } from "express-validator";
import {
	addUserTransaction,
	deleteMultipleTransaction,
	deleteTransaction,
	failedMultipleTransaction,
	failTransaction,
	findTransactionsStat,
	getCachedProduct,
	getDataTransactions,
	getDataTransactionsStat,
	getTransactions,
	getTransactionsStat,
	successMultipleTransaction,
	successTransaction,
} from "../Controllers/TransactionController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";

let router = express.Router();

router
	.route("/")
	.get(
		UserAuth,
		[query("type", "Transaction type is required").notEmpty()],
		getCachedProduct,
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
		[body("id", "Transaction id(s) is required").isArray()],
		successMultipleTransaction
	);

router
	.route("/mark-fail")
	.put(
		UserAuth,
		UserAdminAuth,
		[body("id", "Transaction id(s) is required").isArray()],
		failedMultipleTransaction
	);

router
	.route("/data")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth,
		getCachedProduct, getDataTransactions)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProduct,
		getDataTransactionsStat
	);

router
	.route("/manage-transactions")
	.get(UserAuth, UserNonApiAuth, UserAdminAuth,
		getCachedProduct, getTransactionsStat)
	.post(UserAuth, UserNonApiAuth, UserAdminAuth, getCachedProduct, findTransactionsStat);

router
	.route("/:id")
	.put(UserAuth, UserActive, UserNonApiAuth, deleteTransaction);

router
	.route("/:id/mark-delete")
	.put(UserAuth, UserAdminAuth, UserActive, UserNonApiAuth, deleteTransaction);

router
	.route("/:id/mark-success")
	.put(UserAuth, UserAdminAuth, UserActive, UserNonApiAuth, successTransaction);

router
	.route("/:id/mark-fail")
	.put(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, failTransaction);

export default router;
