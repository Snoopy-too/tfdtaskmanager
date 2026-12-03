<?php
declare(strict_types=1);

$container = require_once __DIR__ . '/../src/bootstrap.php';

use App\Application\Services\ServiceInquiryService;
use App\Domain\Entities\ServiceInquiry;
use App\Infrastructure\Security\SecurityHelper;

SecurityHelper::requireLogin();

/** @var ServiceInquiryService $inquiryService */
$inquiryService = $container->get(ServiceInquiryService::class);

$rawStatus = isset($_GET['status']) ? trim((string)$_GET['status']) : '';
$selectedStatus = in_array($rawStatus, ServiceInquiry::ALLOWED_STATUSES, true) ? $rawStatus : null;

$csrfToken = SecurityHelper::generateCsrfToken();
$error = '';
$success = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $submittedToken = (string)($_POST['csrf_token'] ?? '');
    if (!SecurityHelper::verifyCsrfToken($submittedToken)) {
        $error = 'Security check failed. Please try again.';
    } else {
        $action = (string)($_POST['action'] ?? '');
        $inquiryId = (int)($_POST['inquiry_id'] ?? 0);

        try {
            if ($action === 'update_status') {
                $newStatus = trim((string)($_POST['status'] ?? ''));
                $inquiryService->updateInquiryStatus($inquiryId, $newStatus);
                $query = $selectedStatus !== null ? '?status=' . urlencode($selectedStatus) : '';
                header('Location: inquiries.php' . $query, true, 303);
                exit();
            } elseif ($action === 'delete') {
                $inquiryService->deleteInquiry($inquiryId);
                $query = $selectedStatus !== null ? '?status=' . urlencode($selectedStatus) : '';
                header('Location: inquiries.php' . $query, true, 303);
                exit();
            }
        } catch (\Throwable $e) {
            $error = $e->getMessage();
        }
    }
}

$counts = $inquiryService->getStatusCounts();
$inquiries = $inquiryService->getAllInquiries($selectedStatus);

require_once __DIR__ . '/../templates/header.php';

ob_start();
?>
<a href="services.php" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-sm transition">
    <i class="bi bi-box-arrow-up-right"></i>
    <span>Preview Services Page</span>
</a>
<?php
$headerActionsHtml = ob_get_clean();

renderPageHeader('Service Inquiries', ($counts['all'] ?? 0) . ' total', $headerActionsHtml);
?>

<div class="page-container space-y-5">

    <?php if ($error !== ''): ?>
        <div class="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-sm flex items-center justify-between">
            <span><?php echo SecurityHelper::escape($error); ?></span>
            <button type="button" onclick="this.parentElement.remove()" class="text-rose-400 hover:text-rose-200 text-lg leading-none">&times;</button>
        </div>
    <?php endif; ?>

    <!-- Status Filter Tabs -->
    <div class="flex items-center justify-between border-b border-slate-800/80 pb-2 flex-wrap gap-2">
        <div class="filter-tabs">
            <a href="inquiries.php" class="filter-tab <?php echo $selectedStatus === null ? 'is-active' : ''; ?>">
                <span>All</span>
                <span class="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-800/60 font-semibold"><?php echo (int)($counts['all'] ?? 0); ?></span>
            </a>
            <a href="inquiries.php?status=New" class="filter-tab <?php echo $selectedStatus === ServiceInquiry::STATUS_NEW ? 'is-active' : ''; ?>">
                <span class="w-2 h-2 rounded-full bg-indigo-400"></span>
                <span>New</span>
                <span class="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-800/60 font-semibold"><?php echo (int)($counts[ServiceInquiry::STATUS_NEW] ?? 0); ?></span>
            </a>
            <a href="inquiries.php?status=Contacted" class="filter-tab <?php echo $selectedStatus === ServiceInquiry::STATUS_CONTACTED ? 'is-active' : ''; ?>">
                <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>Contacted</span>
                <span class="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-800/60 font-semibold"><?php echo (int)($counts[ServiceInquiry::STATUS_CONTACTED] ?? 0); ?></span>
            </a>
            <a href="inquiries.php?status=Archived" class="filter-tab <?php echo $selectedStatus === ServiceInquiry::STATUS_ARCHIVED ? 'is-active' : ''; ?>">
                <span class="w-2 h-2 rounded-full bg-slate-400"></span>
                <span>Archived</span>
                <span class="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-800/60 font-semibold"><?php echo (int)($counts[ServiceInquiry::STATUS_ARCHIVED] ?? 0); ?></span>
            </a>
        </div>

        <div class="text-xs text-slate-500 font-medium">
            Showing <?php echo count($inquiries); ?> inquiry<?php echo count($inquiries) === 1 ? '' : ' entries'; ?>
        </div>
    </div>

    <div class="table-responsive">
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 72px;">#</th>
                    <th>Client &amp; Game</th>
                    <th>Services &amp; Stage</th>
                    <th>Details</th>
                    <th style="width: 145px;">Status</th>
                    <th style="width: 130px;">Received</th>
                    <th class="text-right" style="width: 110px;">Actions</th>
                </tr>
            </thead>
            <tbody>
                <?php if (empty($inquiries)): ?>
                    <tr>
                        <td colspan="7" class="text-center py-12 text-slate-400">
                            <div class="max-w-sm mx-auto space-y-2">
                                <p class="text-base font-semibold text-slate-300">No inquiries yet</p>
                                <p class="text-xs text-slate-500">
                                    Incoming quote requests submitted on the public Studio Services sales page will appear here.
                                </p>
                            </div>
                        </td>
                    </tr>
                <?php else: ?>
                    <?php foreach ($inquiries as $inq): ?>
                        <?php
                        $currentQuery = $selectedStatus !== null ? '?status=' . urlencode($selectedStatus) : '';
                        $createdTs = $inq->getCreatedAt() !== '' ? strtotime($inq->getCreatedAt()) : false;
                        ?>
                        <tr>
                            <td class="font-mono text-xs text-slate-400">
                                #<?php echo (int)$inq->getId(); ?>
                            </td>

                            <td>
                                <div class="space-y-0.5">
                                    <div class="font-semibold text-slate-100"><?php echo SecurityHelper::escape($inq->getName()); ?></div>
                                    <div class="text-xs">
                                        <a href="mailto:<?php echo SecurityHelper::escape($inq->getEmail()); ?>" class="text-indigo-400 hover:underline">
                                            <?php echo SecurityHelper::escape($inq->getEmail()); ?>
                                        </a>
                                    </div>
                                    <?php if ($inq->getProjectTitle() !== ''): ?>
                                        <div class="text-xs text-slate-400">
                                            Game: <span class="text-slate-200 font-medium"><?php echo SecurityHelper::escape($inq->getProjectTitle()); ?></span>
                                        </div>
                                    <?php endif; ?>
                                </div>
                            </td>

                            <td>
                                <div class="space-y-1.5">
                                    <div class="flex flex-wrap gap-1">
                                        <?php foreach ($inq->getServiceLabels() as $label): ?>
                                            <span class="status-pill status-pill--boardgame text-[11px]"><?php echo SecurityHelper::escape($label); ?></span>
                                        <?php endforeach; ?>
                                    </div>
                                    <div class="text-[11px] text-slate-400">
                                        Stage: <?php echo SecurityHelper::escape($inq->getStageLabel()); ?>
                                    </div>
                                </div>
                            </td>

                            <td class="max-w-md">
                                <p class="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                                    <?php echo SecurityHelper::escape($inq->getDetails()); ?>
                                </p>
                            </td>

                            <td>
                                <form action="inquiries.php<?php echo SecurityHelper::escape($currentQuery); ?>" method="POST" class="m-0">
                                    <input type="hidden" name="csrf_token" value="<?php echo SecurityHelper::escape($csrfToken); ?>">
                                    <input type="hidden" name="action" value="update_status">
                                    <input type="hidden" name="inquiry_id" value="<?php echo (int)$inq->getId(); ?>">
                                    <select name="status" onchange="this.form.submit()" aria-label="Update inquiry status"
                                        class="text-xs font-semibold rounded-lg px-2.5 py-1.5 cursor-pointer">
                                        <?php foreach (ServiceInquiry::ALLOWED_STATUSES as $st): ?>
                                            <option value="<?php echo SecurityHelper::escape($st); ?>" <?php echo $inq->getStatus() === $st ? 'selected' : ''; ?>>
                                                <?php echo SecurityHelper::escape($st); ?>
                                            </option>
                                        <?php endforeach; ?>
                                    </select>
                                </form>
                            </td>

                            <td class="text-xs text-slate-400 whitespace-nowrap">
                                <?php echo $createdTs ? date('M d, Y H:i', $createdTs) : '—'; ?>
                            </td>

                            <td class="text-right text-xs">
                                <form action="inquiries.php<?php echo SecurityHelper::escape($currentQuery); ?>" method="POST" class="inline">
                                    <input type="hidden" name="csrf_token" value="<?php echo SecurityHelper::escape($csrfToken); ?>">
                                    <input type="hidden" name="action" value="delete">
                                    <input type="hidden" name="inquiry_id" value="<?php echo (int)$inq->getId(); ?>">
                                    <button type="submit" class="text-slate-400 hover:text-rose-400 font-medium transition"
                                        onclick="return showCustomConfirm('Delete inquiry #<?php echo (int)$inq->getId(); ?> permanently?', this.form, 'Delete', 'Delete Inquiry');">
                                        Delete
                                    </button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>

</div>

<?php
require_once __DIR__ . '/../templates/footer.php';
?>
