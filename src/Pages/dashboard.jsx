import React, { useContext } from "react";
import Dashboard from "../Components/Dashboard";
import { GlobalState } from "../Data/Context";
import icon1 from "../Assets/Group (4).png";
import icon2 from "../Assets/Group (3).png";
import icon3 from "../Assets/Group (3).png";
import icon4 from "../Assets/Group (5).png";
import moment from "moment";

const MainDashboard = () => {
	const { wallet, allUsers, numberWithCommas, nairaSignNeutral, pendings } =
		useContext(GlobalState);
	let usersArr = [
		{
			name: "total users",
			number: allUsers?.data
				? numberWithCommas(
						Number(allUsers?.data?.filter(item => !item?.isAdmin)?.length)
				  )
				: 0,
			color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
			link: "/users/users",
			icon: icon1,
			button: true,
		},
		{
			name: "total agents",
			number: allUsers?.data
				? numberWithCommas(
						Number(
							allUsers?.data?.filter(
								item => !item?.isAdmin && item?.privilege === "reseller"
							)?.length
						)
				  )
				: 0,
			color: "linear-gradient(90deg, #F45F83 16.14%, #9E1A2A 101.45%)",
			link: "/users/reseller",
			type: "amount",
			icon: icon2,
		},
		{
			name: `${moment().format("MMMM")}'s transactions`,
			number: `${nairaSignNeutral}${
				wallet?.wallet_details?.transactions?.month
					? numberWithCommas(
							Number(wallet?.wallet_details?.transactions?.month).toFixed(2)
					  )
					: 0
			}`,
			color: "linear-gradient(90.18deg, #3199B7 -52.19%, #144468 81.92%)",
			link: "/transactions",
			icon: icon3,
		},
		{
			name: "todays' sales",
			number: `${nairaSignNeutral}${
				wallet?.wallet_details?.transactions?.day
					? numberWithCommas(
							Number(wallet?.wallet_details?.transactions?.day).toFixed(2)
					  )
					: 0
			}`,
			color: "linear-gradient(90.18deg, #84C7DB -52.19%, #377FB6 81.92%)",
			link: "/transactions",
			icon: icon4,
		},
		{
			name: "total pendings",
			number: `${
				pendings?.paginate?.total
					? numberWithCommas(Number(pendings?.paginate?.total))
					: 0
			}`,
			color: "linear-gradient(96.86deg, #F2E553 18.88%, #FF9900 125.77%)",
			link: "/transactions/pending",
			icon: icon1,
		},
		{
			name: "today's successful transaction count",
			number: wallet?.wallet_details?.transactions?.dayCount
				? numberWithCommas(
						Number(wallet?.wallet_details?.transactions?.dayCount)
				  )
				: 0,
			color: "linear-gradient(90.18deg, #6CB731 -52.19%, #0F5A16 81.92%)",
			icon: icon2,
			button: true,
		},
	];

	return <Dashboard usersArr={usersArr} />;
};

export default MainDashboard;
