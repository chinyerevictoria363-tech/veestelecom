import express from "express";
import {
	addBiller,
	addBillerFunding,
	deleteBiller,
	getBiller,
	getBillerFunding,
	getChosenBalance,
	getChosenPlans,
	getClubKonnectBalance,
	getClubKonnectDataPlans,
	getConsultSMSBalance,
	getDataMeSolutionBalance,
	getDataMeSolutionPlans,
	getDataStationBalance,
	getDataStationPlans,
	getHonourworldBalance,
	getHonourworldDataPlans,
	getHusmoBalance,
	getHusmoPlans,
	getKemtechBalance,
	getKemtechDataPlans,
	getMaskawaSubBalance,
	getMAskawaSubPlans,
	getMCDBalance,
	getMoavoxpayBalance,
	getMoavoxpayDataPlans,
	getOdiscoBalance,
	getOgdamsBalance,
	getOgdamsDataPlans,
	getProviderBalance,
	getProviderPlans,
	getRingoBalance,
	getRingoDataPlans,
	getRossyTechsBalance,
	getRossyTechsPlans,
	getRPIBalance,
	getRPIPlans,
	getSMEPlugPlans,
	getStarnuelBalance,
	getTeetopBalance,
	getTeetopDataPlans,
	getTermiiSMSBalance,
	getUzoBestPlans,
	getVickyBalance,
	getVickyDataPlans,
	getVtpassBalance,
	getVtpassDataPlans,
	updateBiller,
	getEasyAccessBalance,
	getUzoBestBalance,
	getFrankeyConnectBalance,
	getFrankeyConnectToken,
	getFrankeyConnectDataPlans,
	getLegitdatawayBalance,
	getSalompayBalance,
	getWapayBalance,
	getSirpdataBalance,
	getSirpdataDataPlans,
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
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";

let router = express.Router();

export const BillerPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "billerdetails",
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
	.get(UserAuth, UserActive, UserNonApiAuth, getBiller)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminDevAuth,
		BillerPermission,
		[check("name", "Biller name is required").notEmpty()],
		addBiller
	);

router
	.route("/ringo")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getRingoDataPlans);

router
	.route("/ringo/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getRingoBalance);

router
	.route("/smeplug")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getSMEPlugPlans);

// router
// .route("/smeplug/balance")
// .get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getBala);

router
	.route("/chosen")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getChosenPlans);

router
	.route("/chosen/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getChosenBalance);

router
	.route("/husmo")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getHusmoPlans
	);

router
	.route("/husmo/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getHusmoBalance);

router
	.route("/datamesolution")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getDataMeSolutionPlans
	);

router
	.route("/datamesolution/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getDataMeSolutionBalance
	);

router
	.route("/odisco/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getOdiscoBalance);

router
	.route("/starnuel/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getStarnuelBalance);

router
	.route("/maskawasub")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getMAskawaSubPlans
	);

router
	.route("/maskawasub/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getMaskawaSubBalance
	);

router
	.route("/connectsms/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getConsultSMSBalance
	);

router
	.route("/termii/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getTermiiSMSBalance
	);

router
	.route("/easyaccess/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getEasyAccessBalance
	);

router
	.route("/clubkonnect")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getClubKonnectDataPlans
	);

router
	.route("/clubkonnect/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getClubKonnectBalance
	);

router
	.route("/datastation")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getDataStationPlans
	);

router
	.route("/datastation/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getDataStationBalance
	);

router
	.route([
		"/kvdata",
		"/gladtidingsdata",
		"/uzobestgsm",
		"/geodnatechsub",
		"/bello-ventures",
		"/fordlink",
	])
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getProviderPlans
	);

router
	.route([
		"/kvdata/balance",
		"/gladtidingsdata/balance",
		"/uzobestgsm/balance",
		"/geodnatechsub/balance",
		"/bello-ventures/balance",
		"/fordlink/balance",
	])
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getProviderBalance);

router
	.route("/rossytechs")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getRossyTechsPlans
	);

router
	.route("/rossytechs/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getRossyTechsBalance
	);

router
	.route("/rpi")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getRPIPlans);

router
	.route("/rpi/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getRPIBalance);

router
	.route("/ogdams")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getOgdamsDataPlans);

router
	.route("/ogdams/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getOgdamsBalance);

router
	.route("/vtpass")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getVtpassDataPlans
	);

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
		getCachedProductGeneral,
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
	.route("/teetop")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getTeetopDataPlans
	);

router
	.route("/teetop/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getTeetopBalance);

router
	.route("/vickybest")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getVickyDataPlans
	);

router
	.route("/vickybest/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getVickyBalance);

router
	.route(["/moavoxpay", "/mercyfound"])
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getMoavoxpayDataPlans
	);

router
	.route(["/moavoxpay/balance", "/mercyfound/balance"])
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getMoavoxpayBalance
	);

router
	.route("/kemtech")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getKemtechDataPlans
	);

router
	.route("/kemtech/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getKemtechBalance);

router
	.route("/mcd/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getMCDBalance);

router
	.route("/uzobest")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getUzoBestPlans);

router
	.route("/uzobest/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getUzoBestBalance);

router
	.route("/frankeyconnect")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getFrankeyConnectDataPlans
	);

router
	.route("/frankeyconnect/token")
	.get(UserAuth, UserActive, UserNonApiAuth, getFrankeyConnectToken);

router
	.route("/frankeyconnect/balance")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getFrankeyConnectBalance
	);

router
	.route(["/legitdataway/balance", "/pearstelecom/balance"])
	.get(UserAuth, UserActive, UserNonApiAuth, getLegitdatawayBalance);

router
	.route("/salompay/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getSalompayBalance);

router
	.route(["/wapay/balance", "/edivatelecomm/balance"])
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getWapayBalance);

router
	.route("/sirpdata")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getSirpdataDataPlans
	);

router
	.route("/sirpdata/balance")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getSirpdataBalance);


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
		BillerPermission,
		[param("biller", "Biller valid id is required").isMongoId()],
		updateBiller
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		BillerPermission,
		[param("biller", "Biller valid id is required").isMongoId()],
		deleteBiller
	);

export default router;
