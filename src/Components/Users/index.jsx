import React, { useContext, useEffect, useState } from "react";
import moment from "moment";
import { BiCog } from "react-icons/bi";
import { useNavigate, useParams } from "react-router-dom";
import { GlobalState } from "../../Data/Context";
import { ModalComponents } from "../DefaultHeader";
import { Buttons, EmptyComponent } from "../../Utils";
import { AddNotification } from "../Notification";
import LoadMore, { BottomTab } from "../LoadMore";
import avatar from "../../Assets/avatar3.png";
import icon1 from "../../Assets/Analythics.png";
import icon2 from "../../Assets/Сoding.png";
import icon3 from "../../Assets/Money.png";
import { ClipLoader } from "react-spinners";
import { HiThumbDown, HiThumbUp } from "react-icons/hi";
import { MakeBonus } from "../../Pages/wallets/give-bonus";
import { MainPaginate, MainRanger } from "../Transactions";

const Users = () => {
	return <div>Users</div>;
};

export default Users;

export const ThreeBoxBar = ({ list, setSubActive }) => {
	let navigate = useNavigate();
	return (
		<>
			<div className="row mx-0 g-2 g-md-4 py-3 py-md-5">
				{list?.map((item, index) => (
					<div
						onClick={
							setSubActive
								? () => {
										setSubActive(index);
								  }
								: () => {}
						}
						className="col-6 col-md-4 productCard"
						key={index}>
						<div
							className="row mx-0 p-3 eachProduct rounded20 text-white h-100"
							onClick={() => (item?.link ? navigate(item?.link) : {})}
							style={{
								background: item?.color,
							}}>
							<div className="col my-auto d-none d-md-flex">
								<img src={item?.icon} className="img-fluid" alt="Icon" />
							</div>
							<div className="col my-auto">
								<p className="text2 m-0">{item?.number}</p>
								<h6 className="text-capitalize fontReduce2">{item?.name}</h6>
							</div>
						</div>
					</div>
				))}
			</div>
		</>
	);
};

export const UserListOne = () => {
	const { users, numberWithCommas, loadAllUser, getReload, nairaSign } =
		useContext(GlobalState);
	let [data, setData] = useState(null),
		[isOpen, setIsOpen] = useState(false),
		[loading, setLoading] = useState(false),
		[mainUser, setMainUser] = useState(null),
		toggle = () => {
			if (isOpen) {
				setMainUser(null);
			}
			setIsOpen(!isOpen);
		},
		navigate = useNavigate(),
		{ page } = useParams(),
		[isUser, setIsUser] = useState(null),
		toggleNotify = () => {
			setIsUser(null);
		},
		[isDisable, setIsDisable] = useState(null),
		toggleDisable = () => {
			setIsDisable(null);
		},
		[search, setSearch] = useState("");

	useEffect(() => {
		if (search) {
			document.getElementById("Search").addEventListener("search", () => {
				getReload();
			});
			let handleSubmit = async () => {
				if (!search) return;

				await loadAllUser({
					search,
				});
			};
			handleSubmit();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [search]);

	useEffect(() => {
		getReload();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	let handleLoadMore = async () => {
		setLoading(true);
		if (search)
			await loadAllUser({
				limit: Number(
					users?.search_paginate?.nextPage * users?.search_paginate?.limit
				),
				search,
			});
		else
			await loadAllUser({
				limit: Number(users?.paginate?.nextPage * users?.paginate?.limit),
			});
		setLoading(false);
	};

	useEffect(() => {
		if (users?.isFound)
			setData(
				page === "dashboard"
					? users?.mainSearch?.slice(0, 10)
					: users?.mainSearch
			);
		else
			setData(page === "dashboard" ? users?.users?.slice(0, 10) : users?.users);
	}, [users?.users, page, users?.isFound, users?.mainSearch]);

	let [range, setRange] = useState(10);

	const [itemOffset, setItemOffset] = useState(0);
	const endOffset = itemOffset + range;
	if (!data) return;

	const currentItems = data.slice(itemOffset, endOffset);
	const pageCount = Math.ceil(data.length / range);

	const handlePageClick = event => {
		const newOffset = (event.selected * range) % data.length;
		setItemOffset(newOffset);
	};

	let actionArr = [
		{
			name: "Profile",
			type: "link",
			link: `/users/profile`,
		},
		{
			name: "wallet history",
			type: "link",
			link: `/users/wallet`,
		},
		{
			name: "purchase history",
			type: "link",
			link: `/users/purchase`,
		},
		{
			name: "notification",
			type: "button",
			link: `notification`,
		},
		{ name: "disable user", type: "button", link: `disable` },
	];

	return (
		<div className="pb-5 my-5">
			{page !== "dashboard" && (
				<>
					<div className="w-50 w50 mb-3">
						<input
							type="search"
							name="search"
							id="Search"
							className="form-control w-100 py-3 borderColor2"
							placeholder="Type here to search"
							value={search}
							onChange={e => setSearch(e.target.value)}
						/>
					</div>
					<MainRanger range={range} setRange={setRange} />
				</>
			)}
			<div className="bland row mx-0 py-3 text-capitalize">
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend">
					Name
				</div>
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend">
					number
				</div>
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend d-none d-md-flex">
					date
				</div>
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend">
					balance
				</div>
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend d-none d-md-flex">
					Email
				</div>
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend d-none d-md-flex">
					Wallet ID
				</div>
				<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend text-center">
					Action
				</div>
			</div>
			<div className="bland2 row mx-0">
				{currentItems?.length === 0 ? (
					<EmptyComponent subtitle={"Users' list is empty"} />
				) : (
					currentItems?.map((item, index) => (
						<div key={index} className="row mx-0 p-3 border-bottom">
							<div className="col fontReduce2 textTrunc my-auto">
								<div className="d-flex align-items-center w-100">
									<img
										src={item?.avatar ? item?.avatar?.url : avatar}
										alt="User"
										className="img-fluid rounded-circle d-none d-md-flex imgFluid"
										style={{
											height: "3rem",
											width: "3rem",
										}}
									/>
									<span className="fontInherit my-0 ps-0 ps-md-1 textTrunc textTrunc2 fontReduce w-100">
										{item?.lastName} {item?.firstName}
									</span>
								</div>
							</div>
							<div className="col fontReduce textTrunc my-auto">
								{item?.telephone}
							</div>
							<div className="col fontReduce2 textTrunc my-auto d-none d-md-flex">
								{moment(item?.createdAt).format("DD/MM/YYYY")}
							</div>
							<div className="col fontReduce2 textTrunc my-auto d-flex w-100">
								<span className="fontInherit d-none d-md-flex me-md-1">
									{nairaSign}
								</span>{" "}
								<span>
									{numberWithCommas(Number(item?.wallet?.available).toFixed(2))}
								</span>
							</div>
							<div className="col fontReduce2 textTrunc my-auto d-none d-md-flex">
								{item?.email}
							</div>
							<div className="col fontReduce2 textTrunc my-auto d-none d-md-flex">
								{item?.wallet?.wallet_id}
							</div>
							<div
								className="col fontReduce2 textTrunc my-auto myCursor text-center"
								onClick={() => {
									setMainUser(item);
									toggle();
								}}>
								<BiCog className="iconDash" />
							</div>
							<ModalComponents
								title={"Manage User"}
								isOpen={isOpen}
								back={toggle}>
								<div className="row mx-0 g-4 g-md-5">
									{actionArr?.map((a, i) => (
										<div className="col-6 px-3" key={i}>
											<button
												onClick={
													a?.type === "button"
														? a?.link === "notification"
															? () => {
																	setIsUser(mainUser?._id);
															  }
															: a?.link === "disable"
															? () => {
																	setIsDisable(mainUser);
															  }
															: null
														: () =>
																navigate(
																	`${a?.link}/${mainUser?._id}?name=${mainUser?.lastName}_${mainUser?.firstName}`
																)
												}
												className="btn btn-outline-primary1 text-capitalize w-100 py-3">
												{a?.link === "disable"
													? `${mainUser?.status ? "Disable" : "Activate"} user`
													: a?.name}
											</button>
										</div>
									))}
								</div>
							</ModalComponents>
						</div>
					))
				)}
			</div>
			{page !== "dashboard" && (
				<>
					<MainPaginate
						handlePageClick={handlePageClick}
						pageCount={pageCount}
					/>
					<BottomTab
						state={data}
						paginate={users?.isFound ? users?.search_paginate : users?.paginate}
					/>
					<LoadMore
						next={
							users?.isFound
								? users?.search_paginate?.next
								: users?.paginate?.next
						}
						handleLoadMore={handleLoadMore}
						loading={loading}
					/>
				</>
			)}
			<AddNotification isOpen={isUser} back={toggleNotify} />
			<DisableUser
				isOpen={isDisable}
				back={toggleDisable}
				toggleAll={() => {
					setMainUser(null);
					setIsOpen(false);
				}}
			/>
		</div>
	);
};

export const DisableUser = ({ isOpen, back, toggleAll }) => {
	const { manageUserActiveness, allUsers } = useContext(GlobalState);
	let [loading, setLoading] = useState(false),
		[submit, setSubmit] = useState(false);

	useEffect(() => {
		if (submit && allUsers?.isUpdated) {
			setSubmit(false);
			toggleAll();
			back();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [submit, allUsers?.isUpdated]);
	// console.log({ isOpen });
	return (
		<>
			<ModalComponents
				title={`${isOpen?.status ? "Suspend" : "Activate"} User`}
				back={back}
				isOpen={isOpen}>
				<div className="downH2 d-flex">
					<div className="my-auto w-100">
						<form className="d-flex flex-column justify-content-center align-items-center h-100 w-100">
							<p className="text2p">
								Do you want to {isOpen?.status ? "Suspend" : "Activate"} this
								user?
							</p>
							<div className="btn-group mx-auto w-50">
								<Buttons
									loading={loading}
									onClick={async e => {
										e.preventDefault();
										setLoading(true);
										await manageUserActiveness(
											isOpen._id,
											isOpen?.status ? "suspend" : "activate"
										);
										setSubmit(true);
										setLoading(false);
									}}
									width="w-50"
									css="btn-success2 text-capitalize py-3 w-50"
									title={"yes"}
								/>
								<Buttons
									onClick={back}
									width="w-50"
									css="btn-primary1 text-capitalize py-3 w-50"
									title={"no"}
								/>
							</div>
						</form>
					</div>
				</div>
			</ModalComponents>
		</>
	);
};

export const DeleteUser = ({ isOpen, back, toggleAll }) => {
	const { manageUserPrivilege, allUsers } = useContext(GlobalState);
	let [loading, setLoading] = useState(false),
		[submit, setSubmit] = useState(false),
		handleSubmit = async e => {
			e?.preventDefault();
			setLoading(true);
			await manageUserPrivilege(
				isOpen,
				isOpen._id,
				isOpen?.privilege,
				"delete"
			);
			setSubmit(true);
			setLoading(false);
		};

	useEffect(() => {
		if (submit && allUsers?.isDeleted) {
			setSubmit(false);
			toggleAll();
			back();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [submit, allUsers?.isDeleted]);
	// console.log({ isOpen });
	return (
		<>
			<ModalComponents title={`Delete User`} back={back} isOpen={isOpen}>
				<div className="downH2 d-flex">
					<div className="my-auto w-100">
						<form
							className="d-flex flex-column justify-content-center align-items-center h-100 w-100"
							onSubmit={handleSubmit}>
							<p className="text2p">Do you want to delete this user?</p>
							<div className="btn-group mx-auto w-50">
								<Buttons
									loading={loading}
									onClick={handleSubmit}
									width="w-50"
									css="btn-success2 text-capitalize py-3 w-50"
									title={"yes"}
								/>
								<Buttons
									onClick={back}
									width="w-50"
									css="btn-danger text-capitalize py-3 w-50"
									title={"no"}
								/>
							</div>
						</form>
					</div>
				</div>
			</ModalComponents>
		</>
	);
};

export const AdminDetails = ({ privilege }) => {
	let {
		getReload,
		getUserPrivileges,
		numberWithCommas,
		superadmin,
		manager,
		accountant,
		developer,
		marketer,
		topuser,
		reseller,
		user,
		auth,
		nairaSign,
		manageUserActiveness,
		getAllUserTransactionAmount,
	} = useContext(GlobalState);

	let [data, setData] = useState(null),
		[isOpen, setIsOpen] = useState(false),
		[loading, setLoading] = useState(false),
		[load, setLoad] = useState({ isLoad: false, loadData: "" }),
		[mainUser, setMainUser] = useState(null),
		toggle = () => {
			if (isOpen) {
				setMainUser(null);
			}
			setIsOpen(!isOpen);
		},
		navigate = useNavigate(),
		{ page } = useParams(),
		[isUser, setIsUser] = useState(null),
		toggleNotify = () => {
			setIsUser(null);
		},
		[isDisable, setIsDisable] = useState(null),
		toggleDisable = () => {
			setIsDisable(null);
		},
		[isDeleted, setIsDeleted] = useState(null),
		toggleDeleted = () => {
			setIsDeleted(null);
		},
		[isSwitch, setIsSwitch] = useState(null),
		toggleSwitch = () => {
			setIsSwitch(null);
		},
		[search, setSearch] = useState(""),
		[columnUse, setColumnUse] = useState(null);

	useEffect(() => {
		if (search) {
			document.getElementById("Search").addEventListener("search", () => {
				getReload();
			});
			let handleSubmit = async () => {
				if (!search) return;

				await getUserPrivileges(privilege, {
					search,
				});
			};
			handleSubmit();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [search]);

	useEffect(() => {
		getReload();

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		getUserPrivileges(privilege);
		getAllUserTransactionAmount(privilege);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [privilege]);

	useEffect(() => {
		if (privilege === "superadmin") setColumnUse(superadmin);
		if (privilege === "manager") setColumnUse(manager);
		if (privilege === "marketer") setColumnUse(marketer);
		if (privilege === "accountant") setColumnUse(accountant);
		if (privilege === "developer") setColumnUse(developer);
		if (privilege === "topuser") setColumnUse(topuser);
		if (privilege === "reseller") setColumnUse(reseller);
		if (privilege === "user") setColumnUse(user);

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		privilege,
		superadmin,
		manager,
		marketer,
		accountant,
		developer,
		topuser,
		reseller,
		user,
	]);

	let [isBonus, setIsBonus] = useState(false),
		toggleBonus = () => {
			setIsBonus("");
		};

	let handleLoadMore = async () => {
		setLoading(true);
		if (search)
			await getUserPrivileges(privilege, {
				limit: Number(
					columnUse?.search_paginate?.nextPage *
						columnUse?.search_paginate?.limit
				),
				search,
			});
		else
			await getUserPrivileges(privilege, {
				limit: Number(
					columnUse?.paginate?.nextPage * columnUse?.paginate?.limit
				),
			});
		setLoading(false);
	};

	useEffect(() => {
		if (columnUse?.isFound)
			setData(
				page === "dashboard"
					? columnUse?.mainSearch?.slice(0, 10)
					: columnUse?.mainSearch
			);
		else
			setData(
				page === "dashboard" ? columnUse?.data?.slice(0, 10) : columnUse?.data
			);
	}, [
		// eslint-disable-next-line react-hooks/exhaustive-deps
		columnUse?.data,
		page,
		// eslint-disable-next-line react-hooks/exhaustive-deps
		columnUse?.isFound,
		// eslint-disable-next-line react-hooks/exhaustive-deps
		columnUse?.mainSearch,
		privilege,
		manager?.isAdded,
		developer?.isAdded,
		superadmin?.isAdded,
		marketer?.isAdded,
		accountant?.isAdded,
		user?.isAdded,
		reseller?.isAdded,
		topuser?.isAdded,
		manager?.isUpdated,
		developer?.isUpdated,
		superadmin?.isUpdated,
		marketer?.isUpdated,
		accountant?.isUpdated,
		user?.isUpdated,
		reseller?.isUpdated,
		topuser?.isUpdated,
	]);
	let [range, setRange] = useState(10);

	const [itemOffset, setItemOffset] = useState(0);
	const endOffset = itemOffset + range;
	if (!data) return;

	const currentItems = data.slice(itemOffset, endOffset);
	const pageCount = Math.ceil(data.length / range);

	const handlePageClick = event => {
		const newOffset = (event.selected * range) % data.length;
		setItemOffset(newOffset);
	};

	let actionArr = [
		{
			name: "Profile",
			type: "link",
			link: `/users/profile`,
		},
		{
			name: "wallet history",
			type: "link",
			link: `/users/wallet`,
		},
		{
			name: "purchase history",
			type: "link",
			link: `/users/purchase`,
		},
		{
			name: "notification",
			type: "button",
			link: `notification`,
		},
		{
			name: "give bonus",
			type: "button",
			link: `bonus`,
		},
		{ name: "disable user", type: "button", link: `disable` },
		{ name: "switch privilege", type: "button", link: `switch` },
		{ name: "delete user", type: "button", link: `delete` },
	];
	// console.log({ columnUse });
	return (
		<>
			<div className="py-5">
				{page !== "dashboard" && (
					<>
						<div className="w-50 w50 mb-3">
							<input
								type="search"
								name="search"
								id="Search"
								className="form-control w-100 py-3 borderColor2"
								placeholder="Type here to search"
								value={search}
								onChange={e => setSearch(e.target.value)}
							/>
						</div>
						<MainRanger range={range} setRange={setRange} />
					</>
				)}
				<div className="bland row mx-0 py-3 text-capitalize">
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend">
						Name
					</div>
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend">
						number
					</div>
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend d-none d-md-flex">
						date
					</div>
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend d-none d-md-flex">
						Email
					</div>
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend">
						balance
					</div>
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend d-none d-md-flex">
						Wallet ID
					</div>
					<div className="col textTrunc text-uppercase fontReduce fw-bold Lexend text-center">
						Action
					</div>
				</div>
				<div className="bland2 row mx-0">
					{currentItems?.length === 0 ? (
						<EmptyComponent subtitle={`${privilege}' list is empty`} />
					) : (
						currentItems?.map((item, index) => (
							<div key={index} className="row mx-0 p-3 border-bottom">
								<div className="col fontReduce2 textTrunc my-auto">
									<div className="d-flex align-items-center w-100">
										<img
											src={item?.avatar ? item?.avatar?.url : avatar}
											alt="User"
											className="img-fluid rounded-circle d-none d-md-flex imgFluid"
											style={{
												height: "3rem",
												width: "3rem",
											}}
										/>
										<span className="fontInherit my-0 ps-0 ps-md-1 textTrunc textTrunc2 fontReduce w-100">
											{item?.firstName} {item?.lastName}
										</span>
									</div>
								</div>
								<div className="col fontReduce textTrunc my-auto">
									{item?.telephone}
								</div>
								<div className="col fontReduce2 textTrunc my-auto d-none d-md-flex">
									{moment(item?.createdAt).format("DD/MM/YYYY")}
								</div>
								<div className="col fontReduce2 textTrunc my-auto d-none d-md-flex">
									{item?.email}
								</div>
								<div className="col fontReduce2 textTrunc my-auto d-flex w-100">
									<span className="fontInherit d-none d-md-flex me-md-1">
										{nairaSign}
									</span>{" "}
									<span>
										{item?.wallet?.available
											? numberWithCommas(
													Number(item?.wallet?.available).toFixed(2)
											  )
											: 0}
									</span>
								</div>
								<div className="col fontReduce2 textTrunc my-auto d-none d-md-flex">
									{item?.wallet?.wallet_id}
								</div>
								<div className="col fontReduce2 textTrunc my-auto myCursor text-center d-flex align-items-center justify-content-end">
									{auth?.user?._id === item?._id ? null : (
										<>
											<span
												title={`${item?.status ? "Suspend" : "Activate"} ${
													item?.privilege
												}`}
												onClick={async () => {
													setLoad({ isLoad: true, loadData: item?._id });
													await manageUserActiveness(
														item._id,
														item?.status ? "suspend" : "activate"
													);
													setLoad({ isLoad: false, loadData: "" });
												}}
												className="text-capitalize p-1 p-md-2 fontReduce2">
												{load?.isLoad && load?.loadData === item?._id ? (
													<ClipLoader color="black" size={16} />
												) : item?.status ? (
													<HiThumbDown className="iconDash" color="green" />
												) : (
													<HiThumbUp className="iconDash" color="red" />
												)}
											</span>
											<span
												title="More actions"
												className="text-capitalize p-1 p-md-2 fontReduce2"
												onClick={
													auth?.user?._id === item?._id
														? () => {}
														: () => {
																setMainUser(item);
																toggle();
														  }
												}>
												<BiCog className="iconDash" />
											</span>
										</>
									)}
								</div>
							</div>
						))
					)}
				</div>
				<>
					<>
						{page !== "dashboard" && (
							<>
								<MainPaginate
									handlePageClick={handlePageClick}
									pageCount={pageCount}
								/>
							</>
						)}
						<BottomTab
							state={data}
							paginate={
								columnUse?.isFound
									? columnUse?.search_paginate
									: columnUse?.paginate
							}
						/>
						<LoadMore
							next={
								columnUse?.isFound
									? columnUse?.search_paginate?.next
									: columnUse?.paginate?.next
							}
							handleLoadMore={handleLoadMore}
							loading={loading}
						/>
					</>
				</>
			</div>
			<AddNotification isOpen={isUser} back={toggleNotify} />
			<MakeBonus
				isOpen={isBonus ? true : false}
				back={toggleBonus}
				user={isBonus?._id}
			/>
			<DisableUser
				isOpen={isDisable ? true : false}
				back={toggleDisable}
				toggleAll={() => {
					setMainUser(null);
					setIsOpen(false);
				}}
			/>
			<DeleteUser
				isOpen={isDeleted}
				back={toggleDeleted}
				toggleAll={() => {
					setMainUser(null);
					setIsOpen(false);
				}}
			/>
			<SwitchUser
				isOpen={isSwitch}
				back={toggleSwitch}
				toggleAll={() => {
					setMainUser(null);
					setIsOpen(false);
				}}
			/>
			<ModalComponents title={"Manage User"} isOpen={isOpen} back={toggle}>
				<div className="row mx-0 g-4 g-md-5">
					{actionArr
						?.filter(item =>
							mainUser?.isAdmin ? item?.link !== "switch" : item
						)
						?.map((a, i) => (
							<div className="col-6 px-3" key={i}>
								<button
									onClick={
										a?.type === "button"
											? a?.link === "notification"
												? () => {
														setIsUser(mainUser?._id);
												  }
												: a?.link === "bonus"
												? () => {
														setIsBonus(mainUser);
												  }
												: a?.link === "disable"
												? () => {
														setIsDisable(mainUser);
												  }
												: a?.link === "delete"
												? () => {
														setIsDeleted(mainUser);
												  }
												: a?.link === "switch"
												? () => {
														setIsSwitch(mainUser);
												  }
												: null
											: () =>
													navigate(
														`${a?.link}/${mainUser?._id}?name=${mainUser?.firstName}_${mainUser?.lastName}`
													)
									}
									className="btn btn-outline-primary1 text-capitalize w-100 py-3">
									{a?.link === "disable"
										? `${mainUser?.status ? "Disable" : "Activate"} user`
										: a?.name}
								</button>
							</div>
						))}
				</div>
			</ModalComponents>
		</>
	);
};

export const MakeAdmin = ({ isOpen, back, datum, privilege }) => {
	let {
		manager,
		manageUserPrivilege,
		superadmin,
		accountant,
		developer,
		marketer,
		topuser,
		reseller,
		user,
	} = useContext(GlobalState);
	let init = {
			firstName: "",
			lastName: "",
			email: "",
			status: "active",
			telephone: "",
			privilege,
		},
		[state, setState] = useState(init),
		textChange =
			name =>
			({ target: { value } }) => {
				setState({ ...state, [name]: value });
			},
		[shouldEdit, setShouldEdit] = useState(false),
		[newLoad, setNewLoad] = useState(false),
		[submit, setSubmit] = useState(false),
		[columnUse, setColumnUse] = useState(null);

	useEffect(() => {
		if (datum) {
			setState(datum);
			setShouldEdit(true);
		}
	}, [datum]);

	let handleSubmit = async e => {
		e?.preventDefault();
		if (!state?.lastName || !state?.firstName || !state?.email) return;

		setNewLoad(true);
		await manageUserPrivilege(
			{ ...state, privilege },
			datum ? datum?._id : false,
			privilege
		);
		setNewLoad(false);
		setSubmit(true);
	};

	useEffect(() => {
		if (privilege === "superadmin") setColumnUse(superadmin);
		if (privilege === "manager") setColumnUse(manager);
		if (privilege === "marketer") setColumnUse(marketer);
		if (privilege === "accountant") setColumnUse(accountant);
		if (privilege === "developer") setColumnUse(developer);
		if (privilege === "topuser") setColumnUse(topuser);
		if (privilege === "reseller") setColumnUse(reseller);
		if (privilege === "user") setColumnUse(user);

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		privilege,
		superadmin,
		manager,
		marketer,
		accountant,
		developer,
		topuser,
		reseller,
		user,
	]);

	useEffect(() => {
		if (submit && columnUse?.isAdded) {
			setSubmit(false);
			setState(init);
			back();
		}
		if (submit && columnUse?.isUpdated) {
			setSubmit(false);
			setState(init);
			back();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [submit, columnUse?.isAdded, columnUse?.isUpdated]);

	return (
		<>
			<ModalComponents
				title={
					datum ? `update ${datum?.firstName} data` : `add ${privilege} data`
				}
				isOpen={isOpen}
				back={back}>
				<div className="downH2 d-flex">
					<form className="w-100">
						<div className="mb-4">
							<label htmlFor="value">Firstname</label>
							<input
								type={"text"}
								placeholder="Name"
								className="form-control py-3"
								value={state?.firstName}
								onChange={textChange("firstName")}
							/>
						</div>
						<div className="mb-4">
							<label htmlFor="value">Lastname</label>
							<input
								type={"text"}
								placeholder="Name"
								className="form-control py-3"
								value={state?.lastName}
								onChange={textChange("lastName")}
							/>
						</div>
						{!shouldEdit && (
							<div className="mb-4">
								<label htmlFor="value">Email</label>
								<input
									type={"email"}
									placeholder="example@mail.com"
									className="form-control py-3"
									value={state?.email}
									onChange={textChange("email")}
								/>
							</div>
						)}
						<div className="mb-4">
							<label htmlFor="value">Telephone</label>
							<input
								type={"tel"}
								placeholder="080 0000 000"
								className="form-control py-3"
								value={state?.telephone}
								onChange={textChange("telephone")}
							/>
						</div>
						{shouldEdit && (
							<div className="mb-4">
								<label htmlFor="value">Status</label>
								<select
									name="Status"
									className="form-control py-3"
									value={state?.status}
									onChange={textChange("status")}
									id="">
									<option value="">Select status</option>
									<option value="enable">Active</option>
									<option value="disable">Inactive</option>
								</select>
							</div>
						)}
						<Buttons
							title={datum ? `update ${privilege}` : `add ${privilege}`}
							css="btn-primary1 text-capitalize py-3 px-4 px-lg-5 mx-auto my-4"
							width={"w-50 w50"}
							onClick={handleSubmit}
							style={{ borderRadius: "30px" }}
							loading={newLoad}
						/>
					</form>
				</div>
			</ModalComponents>
		</>
	);
};

export const PrivilegeTopper = ({ privilege }) => {
	let {
			numberWithCommas,
			superadmin,
			manager,
			accountant,
			developer,
			marketer,
			topuser,
			reseller,
			user,
			nairaSignNeutral,
			allUsers,
		} = useContext(GlobalState),
		[columnUse, setColumnUse] = useState(null);

	useEffect(() => {
		if (privilege === "superadmin") setColumnUse(superadmin);
		if (privilege === "manager") setColumnUse(manager);
		if (privilege === "marketer") setColumnUse(marketer);
		if (privilege === "accountant") setColumnUse(accountant);
		if (privilege === "developer") setColumnUse(developer);
		if (privilege === "topuser") setColumnUse(topuser);
		if (privilege === "reseller") setColumnUse(reseller);
		if (privilege === "user") setColumnUse(user);

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		privilege,
		superadmin,
		manager,
		marketer,
		accountant,
		developer,
		topuser,
		reseller,
		user,
	]);

	let usersArr = [
		{
			icon: icon1,
			name: `total ${privilege ? privilege : "users"}`,
			number: columnUse?.paginate?.total
				? numberWithCommas(columnUse?.paginate?.total)
				: 0,
			color: "linear-gradient(90.18deg, #84C7DB -52.19%, #377FB6 81.92%)",
		},
		{
			icon: icon2,
			name: "total transactions",
			number: `${nairaSignNeutral}${numberWithCommas(
				Number(
					allUsers?.details?.[privilege]?.transactions ||
						columnUse?.transactions ||
						0
				).toFixed(2)
			)}`,
			color: "linear-gradient(90deg, #D88ADA 16.14%, #CA64FB 101.45%)",
			link: "/transactions",
		},
		{
			icon: icon3,
			name: "wallet balance",
			number: `${nairaSignNeutral}${numberWithCommas(
				Number(
					allUsers?.details?.[privilege]?.wallet || columnUse?.wallet || 0
				).toFixed(2)
			)}`,
			color: "linear-gradient(96.86deg, #F4EA75 18.88%, #F7BA5E 125.77%)",
			link: "/wallets/manage-wallet",
		},
	];
	return (
		<>
			<ThreeBoxBar list={usersArr} />
		</>
	);
};

const SwitchUser = ({ isOpen, back, toggleAll }) => {
	const { manageUserActiveness, user, reseller, topuser } =
		useContext(GlobalState);
	let [loading, setLoading] = useState(false),
		[submit, setSubmit] = useState(false),
		[privilege, setPrivilege] = useState(""),
		[columnUse, setColumnUse] = useState(null);

	useEffect(() => {
		setPrivilege(isOpen?.privilege);
	}, [isOpen?.privilege]);

	useEffect(() => {
		if (privilege === "topuser") setColumnUse(topuser);
		if (privilege === "reseller") setColumnUse(reseller);
		if (privilege === "user") setColumnUse(user);

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [privilege, topuser, reseller, user]);

	useEffect(() => {
		if (submit && columnUse?.isUpdated) {
			setSubmit(false);
			toggleAll();
			back();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [submit, columnUse?.isUpdated]);
	// console.log({ isOpen });

	let switchcase = [
		{
			name: "Top user",
			case: "topuser",
		},
		{
			name: "Reseller",
			case: "reseller",
		},
		{
			name: "User",
			case: "user",
		},
	];

	return (
		<>
			<ModalComponents
				title={`Switch User Privilege`}
				back={back}
				isOpen={isOpen}>
				<div className="downH2 d-flex">
					<div className="my-auto w-100">
						<form className="d-flex flex-column justify-content-center align-items-center h-100 w-100">
							<div className="w-100 d-block py-5">
								<label htmlFor="Privilege" className="Lexend">
									Switch privilege from {isOpen?.privilege}
								</label>
								<div className="row mx-0 g-3">
									{switchcase?.map((item, i) => (
										<div className="col p-2" key={i}>
											<div
												className={`btn ${
													privilege === item?.case
														? "btn-primary1"
														: "btn-outline-primary1"
												} w-100 h-100 text-capitalize py-3 py-md-5 rounded20`}
												onClick={() => setPrivilege(item?.case)}>
												{item?.name}
											</div>
										</div>
									))}
								</div>
							</div>
							<div className="btn-group mx-auto w-50">
								<Buttons
									loading={loading}
									onClick={async e => {
										e.preventDefault();
										if (privilege === isOpen?.privilege) return;
										setLoading(true);
										await manageUserActiveness(isOpen._id, privilege, "put");
										setSubmit(true);
										setLoading(false);
									}}
									width="w-50"
									css="btn-success2 text-capitalize py-3 w-50"
									title={"yes"}
								/>
								<Buttons
									onClick={back}
									width="w-50"
									css="btn-primary1 text-capitalize py-3 w-50"
									title={"no"}
								/>
							</div>
						</form>
					</div>
				</div>
			</ModalComponents>
		</>
	);
};
