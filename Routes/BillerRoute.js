import express from "express";
import {
	addBiller,
	addBillerFunding,
	deleteBiller,
	getBiller,
	getBillerFunding,
	getChosenBalance,
	getChosenPlans,
	getHonourworldBalance,
	getHonourworldDataPlans,
	getHusmoBalance,
	getHusmoPlans,
	getMCDBalance,
	getOgdamsBalance,
	getOgdamsDataPlans,
	getRingoBalance,
	getRingoDataPlans,
	getRPIBalance,
	getRPIPlans,
	getSMEPlugPlans,
	getUzoBestPlans,
	getVtpassBalance,
	getVtpassDataPlans,
	updateBiller,
} from "../Controllers/BillerController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserAdminDevAuth,
	UserNonApiAuth,
	UserAdminManagerAuth,
} from "../Middlewares/Auth.js";
import { check, param } from "express-validator";
import { getCachedProduct } from "../Controllers/TransactionController.js";

let router = express.Router();

router
	.route("/")
	.get(UserAuth, UserActive, UserNonApiAuth, getCachedProduct, getBiller)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminDevAuth,
		[check("name", "Biller name is required").notEmpty()],
		addBiller
	);

router
	.route("/ringo")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, 
		getCachedProduct,getRingoDataPlans);

router
	.route("/ringo/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getRingoBalance);

router
	.route("/smeplug")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, 
		getCachedProduct,getSMEPlugPlans);

// router
// .route("/smeplug/balance")
// .get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getBala);

router
	.route("/chosen")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, 
		getCachedProduct,getChosenPlans);

router
	.route("/chosen/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getChosenBalance);

router
	.route("/husmo")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, 
		getCachedProduct,getHusmoPlans);

router
	.route("/husmo/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getHusmoBalance);

router
	.route("/rpi")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getCachedProduct, getRPIPlans);

router
	.route("/rpi/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getRPIBalance);

router
	.route("/ogdams")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getCachedProduct, getOgdamsDataPlans);

router
	.route("/ogdams/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getOgdamsBalance);

router
	.route("/vtpass")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth,
		 getCachedProduct, getVtpassDataPlans);

router
	.route("/vtpass/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getVtpassBalance);

router
	.route("/honourworld")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProduct,
		getHonourworldDataPlans
	);

router
	.route("/honourworld/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getHonourworldBalance
	);

router
	.route("/mcd/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getMCDBalance);

router
	.route("/uzobest")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, 
		getCachedProduct,getUzoBestPlans);

router
	.route("/manage-biller-funding")
	.get(UserAuth, UserNonApiAuth, UserAdminAuth, getBillerFunding)
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		[
			check("biller", "Valid biller _id is required").isMongoId(),
			check("amount", "Amount required").isNumeric(),
		],
		addBillerFunding
	);

router
	.route("/:biller")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("biller", "Biller valid id is required").isMongoId()],
		updateBiller
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[param("biller", "Biller valid id is required").isMongoId()],
		deleteBiller
	);

export default router;
