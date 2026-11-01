import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Plus, Clock3, X } from "lucide-react";
import { DataTable } from "../../components/Table";
import type { ColumnDef } from "../../components/TableTypes";
import CouponCreate from "./CreateCoupon";
import { useAppDispatch, useAppSelector } from "../../hooks/hooks";
import { addToast } from "../../store/slice/uiSlice";
import {
  clearCouponError,
  deleteCoupon,
  getAllCoupons,
  updateCouponStatus,
} from "../../store/slice/couponSlice";
import DotMenu from "../../components/DotMenu";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";
import type { Coupon } from "../../types";
import { exportTableData } from "../../utils/exportToExcel";
import { FetchApi } from "../../api/Fetch";

interface TableRow {
  id: string;
  title: string;
  promoCode: string;
  discount: string;
  revenue: string;
  bookings: number;
  conversion: string;
  status: "Active" | "Paused" | "Expired";
  expiryDate: string;
}

interface OfferItem {
  _id: string;
  title: string;
  message: string;
  discountPercent: number;
  startAt: string;
  endAt: string;
  isActive: boolean;
  isSent: boolean;
  sentAt?: string | null;
  createdAt: string;
}

const defaultOfferForm = {
  title: "",
  message: "",
  discountPercent: "30",
  startAt: "",
  endAt: "",
};

export default function OffersPromotionSection() {
  const dispatch = useAppDispatch();

  const { message, error, coupons } = useAppSelector((state) => state.coupon);
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [openCreate, setOpenCreate] = useState(false);
  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [offerForm, setOfferForm] = useState(defaultOfferForm);
  const [offerEditingId, setOfferEditingId] = useState<string | null>(null);
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  const loadOffers = useCallback(async () => {
    if (!accessToken) return;

    try {
      const response = await FetchApi<{
        success: boolean;
        message: string;
        data: { offers: OfferItem[] };
      }>({
        endpoint: "/admin/offers",
        method: "GET",
        token: accessToken,
      });

      setOffers(response?.data?.offers ?? []);
    } catch (loadError: any) {
      console.error("Failed to load offers", loadError);
    }
  }, [accessToken]);

  useEffect(() => {
    dispatch(getAllCoupons());
    void loadOffers();
  }, [dispatch, loadOffers]);

  useEffect(() => {
    if (message) {
      dispatch(addToast({ type: "success", text: message }));
      dispatch(getAllCoupons());
      setOpenCreate(false);
      setSelectedCoupon(null);
      dispatch(clearCouponError());
    }

    if (error) {
      dispatch(addToast({ type: "error", text: error }));
      dispatch(clearCouponError());
    }
  }, [message, error, dispatch]);

  const columns = useMemo<ColumnDef<TableRow>[]>(
    () => [
      {
        key: "campaign",
        header: "Title",
        accessor: "title",
      },
      {
        key: "promoCode",
        header: "Coupon CODE",
        accessor: "promoCode",
        render: (value) => (
          <span className="font-mono text-sm bg-slate-100 px-2 py-1 rounded-md">
            {String(value)}
          </span>
        ),
      },
      {
        key: "discount",
        header: "DISCOUNT",
        accessor: "discount",
      },
      {
        key: "revenue",
        header: "REVENUE",
        accessor: "revenue",
      },
      {
        key: "bookings",
        header: "BOOKINGS",
        accessor: "bookings",
      },
      {
        key: "conversion",
        header: "CONVERSION",
        accessor: "conversion",
      },
      {
        key: "status",
        header: "STATUS",
        accessor: "status",
        render: (_value, row) => {
          const coupon = coupons.find((c) => c._id === row.id);
          const isActive = coupon?.isActive ?? false;

          return (
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={isActive}
                onChange={() => {
                  if (!coupon) return;

                  dispatch(
                    updateCouponStatus({
                      id: coupon._id,
                      isActive: !coupon.isActive,
                    }),
                  );
                }}
              />

              <div className="w-11 h-6 bg-gray-300 rounded-full peer peer-checked:bg-green-500 transition-colors">
                <div
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                    isActive ? "translate-x-5" : ""
                  }`}
                />
              </div>
            </label>
          );
        },
      },
      {
        key: "expiryDate",
        header: "EXPIRY DATE",
        accessor: "expiryDate",
      },
      {
        key: "actions",
        header: "ACTIONS",
        accessor: "id",
        render: (_, row) => {
          return (
            <DotMenu
              onEdit={() => {
                const coupon = coupons.find((c) => c._id === row.id);

                setSelectedCoupon(coupon ?? null);
                setOpenCreate(true);
              }}
              onDelete={() => handleDelete(row.id)}
            />
          );
        },
      },
    ],
    [coupons, dispatch],
  );

  const tableData: TableRow[] = useMemo(() => {
    return coupons.map((coupon) => {
      const isExpired = new Date(coupon.endDate) < new Date();

      return {
        id: coupon._id,
        title: coupon.title ?? "",
        promoCode: coupon.code ?? "",
        discount:
          coupon.discountType === "percentage"
            ? `${coupon.discountValue}%`
            : `₹${coupon.discountValue}`,
        revenue: "₹0",
        bookings: coupon.usedCount ?? 0,
        conversion: "0%",
        status: isExpired ? "Expired" : coupon.isActive ? "Active" : "Paused",
        expiryDate: new Date(coupon.endDate).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      };
    });
  }, [coupons]);

  const handleDelete = (id: string) => {
    setDeleteId(id);
    setDeleteModal(true);
  };

  const confirmDelete = () => {
    if (!deleteId) return;

    dispatch(deleteCoupon(deleteId));
    setDeleteModal(false);
    setDeleteId(null);
  };

  const handleExport = () => {
    exportTableData(tableData as any, columns, "Coupon");
  };

  const handleCreate = () => {
    setSelectedCoupon(null);
    setOpenCreate(true);
  };

  const handleClose = () => {
    setOpenCreate(false);
    setSelectedCoupon(null);
  };

  const handleOfferSubmit = async () => {
    if (!accessToken) {
      setOfferError("Admin session expired. Please sign in again.");
      return;
    }

    if (!offerForm.title.trim() || !offerForm.message.trim() || !offerForm.startAt || !offerForm.endAt) {
      setOfferError("Title, message, start time, and end time are required.");
      return;
    }

    setOfferSubmitting(true);
    setOfferError(null);

    try {
      const payload = {
        title: offerForm.title.trim(),
        message: offerForm.message.trim(),
        discountPercent: Number(offerForm.discountPercent || 0),
        startAt: new Date(offerForm.startAt).toISOString(),
        endAt: new Date(offerForm.endAt).toISOString(),
      };

      const endpoint = offerEditingId ? `/admin/offers/${offerEditingId}` : "/admin/offers";
      const method = offerEditingId ? "PUT" : "POST";

      await FetchApi({
        endpoint,
        method,
        body: payload,
        token: accessToken,
      });

      setOfferForm(defaultOfferForm);
      setOfferEditingId(null);
      setOfferFormOpen(false);
      await loadOffers();
    } catch (submitError: any) {
      setOfferError(submitError?.message || "Failed to save offer.");
    } finally {
      setOfferSubmitting(false);
    }
  };

  const startEditOffer = (offer: OfferItem) => {
    setOfferEditingId(offer._id);
    setOfferForm({
      title: offer.title,
      message: offer.message,
      discountPercent: String(offer.discountPercent ?? 30),
      startAt: offer.startAt ? new Date(offer.startAt).toISOString().slice(0, 16) : "",
      endAt: offer.endAt ? new Date(offer.endAt).toISOString().slice(0, 16) : "",
    });
    setOfferFormOpen(true);
  };

  const toggleOfferStatus = async (offer: OfferItem) => {
    if (!accessToken) return;

    try {
      await FetchApi({
        endpoint: `/admin/offers/${offer._id}/status`,
        method: "PATCH",
        body: { isActive: !offer.isActive },
        token: accessToken,
      });
      await loadOffers();
    } catch (toggleError: any) {
      console.error("Failed to toggle offer status", toggleError);
    }
  };

  const deleteOffer = async (offerId: string) => {
    if (!accessToken) return;

    try {
      await FetchApi({
        endpoint: `/admin/offers/${offerId}`,
        method: "DELETE",
        token: accessToken,
      });
      await loadOffers();
    } catch (deleteError: any) {
      console.error("Failed to delete offer", deleteError);
    }
  };

  if (openCreate) {
    return <CouponCreate coupon={selectedCoupon} onClose={handleClose} />;
  }

  return (
    <>
      <div className="space-y-6 py-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              Coupon & Offers
            </h1>

            <p className="text-sm text-slate-500 mt-1">
              Manage promotional Coupon and discount offers.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors text-sm font-medium"
            >
              <Download size={18} />
              Export
            </button>

            <button
              onClick={() => {
                setOfferForm(defaultOfferForm);
                setOfferEditingId(null);
                setOfferFormOpen(true);
                setOfferError(null);
              }}
              className="flex cursor-pointer items-center gap-2 px-4 py-2 bg-[#003B1F] text-white rounded-md transition-colors text-sm font-medium shadow-sm hover:bg-[#2f218f] hover:shadow-md"
            >
              <Plus size={18} />
              New Campaign
            </button>
          </div>
        </div>

        {offerFormOpen && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">
                  {offerEditingId ? "Edit Offer" : "Create Offer"}
                </h3>
                <p className="text-sm text-slate-500">Scheduled push notification to mobile users.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOfferFormOpen(false);
                  setOfferEditingId(null);
                  setOfferError(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100"
                aria-label="Close offer form"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Offer title</span>
                <input
                  value={offerForm.title}
                  onChange={(event) => setOfferForm((current) => ({ ...current, title: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none ring-0 transition focus:border-[#003B1F] focus:bg-white"
                  placeholder="Spring Sale"
                />
              </label>

              <label className="space-y-2 md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Push message</span>
                <textarea
                  rows={3}
                  value={offerForm.message}
                  onChange={(event) => setOfferForm((current) => ({ ...current, message: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#003B1F] focus:bg-white"
                  placeholder="🔥 Special Offer! 30% OFF — Limited Time Offer"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Discount %</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={offerForm.discountPercent}
                  onChange={(event) => setOfferForm((current) => ({ ...current, discountPercent: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#003B1F] focus:bg-white"
                />
              </label>

              <div className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Status</span>
                <div className="flex h-[46px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                  <Clock3 size={15} className="mr-2" />
                  Scheduled push delivery
                </div>
              </div>

              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Starts at</span>
                <input
                  type="datetime-local"
                  value={offerForm.startAt}
                  onChange={(event) => setOfferForm((current) => ({ ...current, startAt: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#003B1F] focus:bg-white"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Ends at</span>
                <input
                  type="datetime-local"
                  value={offerForm.endAt}
                  onChange={(event) => setOfferForm((current) => ({ ...current, endAt: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#003B1F] focus:bg-white"
                />
              </label>
            </div>

            {offerError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {offerError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setOfferFormOpen(false);
                  setOfferEditingId(null);
                  setOfferError(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleOfferSubmit}
                disabled={offerSubmitting}
                className="rounded-xl bg-[#003B1F] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0d3d2d] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {offerSubmitting ? "Saving..." : offerEditingId ? "Update Offer" : "Create Offer"}
              </button>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-lg transition-shadow duration-300">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">All Coupons</h3>
          </div>

          <div className="p-4">
            <DataTable
              data={tableData}
              columns={columns}
              rowKey="id"
              defaultView="table"
              searchKeys={["title", "promoCode", "status"]}
              searchPlaceholder="Search campaigns..."
            />
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={deleteModal}
        title="Are you sure you want to delete this coupon?"
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleteModal(false);
          setDeleteId(null);
        }}
      />
    </>
  );
}
