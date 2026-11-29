import 'package:omni_salon_mobile/core/api/api_service.dart';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:omni_salon_mobile/core/theme/app_theme.dart';
import 'package:omni_salon_mobile/models/service.dart';
import 'package:omni_salon_mobile/models/branch.dart';
import 'package:omni_salon_mobile/models/stylist.dart';
import 'package:omni_salon_mobile/components/editorial_image.dart';
import 'package:omni_salon_mobile/components/marquee_banner.dart';
import 'package:omni_salon_mobile/pages/user/stylists_page.dart';
import 'package:omni_salon_mobile/pages/user/booking_page.dart';
import 'package:omni_salon_mobile/pages/user/branches_page.dart';
import 'package:omni_salon_mobile/pages/user/services_page.dart';

class HomeScreen extends StatefulWidget {
  final Function(int)? onNavigateToTab;
  final Branch? selectedBranch;
  final void Function({String? serviceId, String? stylistId, String? branchId})? onNavigateToBooking;

  const HomeScreen({
    super.key,
    this.onNavigateToTab,
    this.selectedBranch,
    this.onNavigateToBooking,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final currencyFormat = NumberFormat.currency(locale: 'vi_VN', symbol: '₫', decimalDigits: 0);

  List<SalonService> _featuredServices = [];
  List<Stylist> _featuredStylists = [];
  List<Branch> _branches = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    AppTheme.isDarkModeNotifier.addListener(_onThemeChanged);
    _loadData();
  }

  void _onThemeChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    AppTheme.isDarkModeNotifier.removeListener(_onThemeChanged);
    super.dispose();
  }

  @override
  void reassemble() {
    super.reassemble();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);
    final services = await ApiService.fetchServices();
    final stylists = await ApiService.fetchStylists();
    final branches = await ApiService.fetchBranches();

    if (!mounted) return;
    setState(() {
      _featuredServices = services.take(4).toList();
      _featuredStylists = stylists.take(6).toList();
      _branches = branches.take(3).toList();
      _isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<bool>(
      valueListenable: AppTheme.isDarkModeNotifier,
      builder: (context, isDark, _) {
        if (_isLoading) {
          return const Center(
            child: CircularProgressIndicator(color: AppTheme.accentGold, strokeWidth: 2),
          );
        }

        return RefreshIndicator(
          color: AppTheme.accentGold,
          backgroundColor: AppTheme.surfaceCard,
          onRefresh: _loadData,
          child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          // Hero banner
          SliverToBoxAdapter(
            child: _buildHeroBanner(context),
          ),

          // Marquee banner
          const SliverToBoxAdapter(
            child: MarqueeBanner(),
          ),

          // Bento grid
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 28, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'ĐIỂM KHÁC BIỆT',
                    style: AppTheme.labelUppercase(fontSize: 11, color: AppTheme.accentGold),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'TRẢI NGHIỆM CHUẨN MỰC BARBER',
                    style: AppTheme.headingMedium(fontSize: 22),
                  ),
                  const SizedBox(height: 14),
                  _buildAsymmetricBentoGrid(),
                ],
              ),
            ),
          ),

          // Styling banner
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: _buildAiStudioBanner(),
            ),
          ),

          // Dịch vụ nổi bật
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 24, 16, 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'DANH MỤC DỊCH VỤ',
                          style: AppTheme.labelUppercase(fontSize: 10.5, color: AppTheme.accentGold),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'DỊCH VỤ TIÊU BIỂU',
                          style: AppTheme.headingMedium(fontSize: 22),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  GestureDetector(
                    onTap: () {
                      if (widget.onNavigateToTab != null) widget.onNavigateToTab!(1);
                    },
                    child: Text(
                      'Xem tất cả →',
                      style: AppTheme.bodySmall(color: AppTheme.accentGold, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
          ),

          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) {
                  final service = _featuredServices[index];
                  return _buildServiceCard(service);
                },
                childCount: _featuredServices.length,
              ),
            ),
          ),

          // Đội ngũ thợ tạo mẫu
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 24, 16, 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'NGHỆ NHÂN TẠO MẪU',
                          style: AppTheme.labelUppercase(fontSize: 10.5, color: AppTheme.accentGold),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'MASTER STYLIST & ART DIRECTOR',
                          style: AppTheme.headingMedium(fontSize: 19),
                          maxLines: 2,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  GestureDetector(
                    onTap: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const StylistsScreen()),
                      );
                    },
                    child: Text(
                      'Xem toàn bộ thợ →',
                      style: AppTheme.bodySmall(color: AppTheme.accentGold, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
          ),

          SliverToBoxAdapter(
            child: SizedBox(
              height: 248,
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: _featuredStylists.length,
                itemBuilder: (context, idx) {
                  final sty = _featuredStylists[idx];
                  return _buildStylistPreviewCard(sty);
                },
              ),
            ),
          ),

          // Danh sách chi nhánh
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 28, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'MẠNG LƯỚI KHÔNG GIAN',
                              style: AppTheme.labelUppercase(fontSize: 10.5, color: AppTheme.accentGold),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'HỆ THỐNG CHI NHÁNH OMNI',
                              style: AppTheme.headingMedium(fontSize: 22),
                            ),
                          ],
                        ),
                      ),
                      GestureDetector(
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const BranchesScreen()),
                          );
                        },
                        child: Text(
                          'Xem toàn bộ chi nhánh →',
                          style: AppTheme.bodySmall(
                            color: AppTheme.accentGold,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  ..._branches.map((b) => _buildBranchCard(b)),
                  const SizedBox(height: 24),
                ],
              ),
            ),
          ),
        ],
      ),
    );
      },
    );
  }

  // AI Studio 3D Teaser Card
  Widget _buildAiStudioBanner() {
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.surfaceCard,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.accentGold.withValues(alpha: 0.5), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: AppTheme.accentGold.withValues(alpha: 0.12),
            blurRadius: 14,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppTheme.accentGold.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppTheme.accentGold.withValues(alpha: 0.4)),
              ),
              child: const Icon(Icons.auto_awesome_rounded, color: AppTheme.accentGold, size: 26),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 5,
                    runSpacing: 2,
                    children: [
                      Text('OMNI AI STUDIO 3D', style: AppTheme.labelUppercase(fontSize: 9.5, color: AppTheme.accentGold)),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1.5),
                        decoration: BoxDecoration(
                          color: AppTheme.statusSuccess.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(3),
                        ),
                        child: const Text('THỬ TÓC AR', style: TextStyle(fontSize: 8, fontWeight: FontWeight.w800, color: AppTheme.statusSuccess)),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Thử Kiểu Tóc 3D Trên Khuôn Mặt',
                    style: AppTheme.headingSmall(fontSize: 14.5, color: AppTheme.textPrimary),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Tự động nhận diện ngũ quan & phối màu nhuộm thời thượng',
                    style: AppTheme.bodySmall(fontSize: 10.5, color: AppTheme.textSecondary),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            ElevatedButton(
              onPressed: () {
                if (widget.onNavigateToTab != null) widget.onNavigateToTab!(3);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.accentGold,
                foregroundColor: AppTheme.charcoal,
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: const Text('Trải Nghiệm', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppTheme.charcoal)),
            ),
          ],
        ),
      ),
    );
  }

  // Thẻ thợ tạo mẫu Master Stylist nằm ngang
  Widget _buildStylistPreviewCard(Stylist s) {
    return Container(
      width: 200,
      margin: const EdgeInsets.only(right: 14),
      decoration: BoxDecoration(
        color: AppTheme.surfaceCard,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(9)),
            child: SizedBox(
              height: 125,
              width: double.infinity,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  EditorialImage(imageUrl: s.avatar, fit: BoxFit.cover),
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Colors.transparent, Colors.black.withValues(alpha: 0.7)],
                      ),
                    ),
                  ),
                  Positioned(
                    top: 6,
                    right: 6,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.7),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.star_rounded, size: 12, color: AppTheme.accentGold),
                          const SizedBox(width: 2),
                          Text('${s.rating}', style: const TextStyle(fontSize: 10, color: Colors.white, fontWeight: FontWeight.w700)),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                  decoration: BoxDecoration(
                    color: AppTheme.accentGold.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(3),
                  ),
                  child: Text(s.level.toUpperCase(), style: AppTheme.labelUppercase(fontSize: 8.5, color: AppTheme.accentGold)),
                ),
                const SizedBox(height: 3),
                Text(s.name, style: AppTheme.headingSmall(fontSize: 14), maxLines: 1, overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Text('${s.experienceYears}+ Năm KN • ${s.branchName.split("-").last.trim()}', style: AppTheme.bodySmall(fontSize: 10.5, color: AppTheme.textSecondary), maxLines: 1),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  height: 32,
                  child: ElevatedButton(
                    onPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => BookingScreen(
                            preselectedBranchId: s.branchId,
                            preselectedStylistId: s.id,
                          ),
                        ),
                      );
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.accentGold,
                      foregroundColor: AppTheme.charcoal,
                      padding: EdgeInsets.zero,
                      minimumSize: Size.zero,
                    ),
                    child: const Text('Đặt Lịch', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // Hero banner
  Widget _buildHeroBanner(BuildContext context) {
    return Container(
      width: double.infinity,
      height: 440,
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Stack(
          fit: StackFit.expand,
          children: [
            EditorialImage(
              imageUrl: ApiService.getImageUrl('Men_Grooming_Products/DichVu_Men/CBDV1.jpg'),
              fit: BoxFit.cover,
            ),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    AppTheme.charcoal.withValues(alpha: 0.2),
                    AppTheme.charcoal.withValues(alpha: 0.65),
                    AppTheme.charcoal.withValues(alpha: 0.95),
                  ],
                  stops: const [0.0, 0.5, 1.0],
                ),
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 24,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'CHUẨN MỰC BARBERSHOP ĐƯƠNG ĐẠI',
                    style: AppTheme.labelUppercase(
                      fontSize: 10.5,
                      color: AppTheme.accentGold,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'BẢN LĨNH PHÁI MẠNH',
                    style: AppTheme.headingLarge(
                      fontSize: 26,
                      color: AppTheme.textLight,
                    ),
                  ),
                  const SizedBox(height: 10),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(20),
                    child: BackdropFilter(
                      filter: ImageFilter.blur(sigmaX: 8, sigmaY: 8),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: AppTheme.charcoal.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: Colors.white.withValues(alpha: 0.15)),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.verified_outlined, size: 15, color: AppTheme.accentGold),
                            const SizedBox(width: 4),
                            Text(
                              'Hệ thống Barbershop • Bảo hành kiểu tóc 7 ngày',
                              style: AppTheme.bodySmall(
                                fontSize: 11.5,
                                color: AppTheme.textLight,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            if (widget.onNavigateToTab != null) widget.onNavigateToTab!(2);
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppTheme.accentGold,
                            foregroundColor: AppTheme.charcoal,
                            padding: const EdgeInsets.symmetric(vertical: 13),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          child: Text(
                            'Đặt Lịch Hẹn Ngay',
                            style: AppTheme.bodyMedium(
                              color: AppTheme.charcoal,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      OutlinedButton(
                        onPressed: () {
                          if (widget.onNavigateToTab != null) widget.onNavigateToTab!(1);
                        },
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppTheme.textLight,
                          side: BorderSide(color: AppTheme.textLight.withValues(alpha: 0.4), width: 1.2),
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        child: Text(
                          'Xem bảng giá →',
                          style: AppTheme.bodyMedium(
                            color: AppTheme.textLight,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Bento grid
  Widget _buildAsymmetricBentoGrid() {
    return Column(
      children: [
        _buildBentoCard(
          height: 160,
          title: 'Không Gian Authentic Barbershop',
          tag: 'KHÔNG GIAN ĐẶC QUYỀN',
          imageUrl: ApiService.getImageUrl('Men_Grooming_Products/ChiNhanh_Omni/CN1.jpg'),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              flex: 12,
              child: _buildBentoCard(
                height: 210,
                title: 'Master Barber',
                tag: 'TAY NGHỀ',
                imageUrl: ApiService.getImageUrl('Men_Grooming_Products/DichVu_Men/DV1.jpg'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 10,
              child: _buildBentoCard(
                height: 210,
                title: 'Pomade & Dược Liệu',
                tag: 'CHẤT LƯỢNG',
                imageUrl: ApiService.getImageUrl('Men_Grooming_Products/01_Sap_Vuot_Toc_Clay_Wax/Apestomen/Apestomen_Volcanic_Clay.jpg'),
                fit: BoxFit.contain,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        _buildBentoCard(
          height: 140,
          title: 'Gội dưỡng sinh & Bấm huyệt thư giãn',
          tag: 'THƯ GIÃN CHUYÊN SÂU',
          imageUrl: ApiService.getImageUrl('Men_Grooming_Products/DichVu_Men/DV7.jpg'),
        ),
      ],
    );
  }

  Widget _buildBentoCard({
    required double height,
    required String title,
    String? subtitle,
    required String tag,
    required String imageUrl,
    BoxFit fit = BoxFit.cover,
  }) {
    return Container(
      height: height,
      width: double.infinity,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.borderColor),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(9),
        child: Stack(
          fit: StackFit.expand,
          children: [
            EditorialImage(
              imageUrl: imageUrl,
              fit: fit,
            ),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.black.withValues(alpha: 0.15),
                    Colors.black.withValues(alpha: 0.8),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 14,
              right: 14,
              bottom: 12,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    tag,
                    style: AppTheme.labelUppercase(fontSize: 9.5, color: AppTheme.accentGold),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    title,
                    style: AppTheme.headingSmall(fontSize: 15, color: AppTheme.textLight),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (subtitle != null && subtitle.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: AppTheme.bodySmall(fontSize: 11, color: AppTheme.textLightSecondary),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildServiceCard(SalonService s) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: AppTheme.surfaceCard,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.borderColor),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(10),
          onTap: () {
            ServicesScreen.showServiceDetailModal(
              context,
              service: s,
              onNavigateToBooking: widget.onNavigateToBooking ??
                  ({String? serviceId, String? stylistId, String? branchId}) {
                    if (widget.onNavigateToTab != null) {
                      widget.onNavigateToTab!(2);
                    }
                  },
            );
          },
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: SizedBox(
                    width: 60,
                    height: 60,
                    child: EditorialImage(
                      imageUrl: s.image,
                      fit: BoxFit.cover,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        s.category.toUpperCase(),
                        style: AppTheme.labelUppercase(fontSize: 9.5, color: AppTheme.accentGold),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        s.name,
                        style: AppTheme.headingSmall(fontSize: 15),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 5),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            currencyFormat.format(s.price),
                            style: AppTheme.headingSmall(fontSize: 15, color: AppTheme.accentGold),
                          ),
                          Row(
                            children: [
                              Icon(Icons.schedule_rounded, size: 13, color: AppTheme.textSecondary),
                              const SizedBox(width: 3),
                              Text(
                                '${s.duration} phút',
                                style: AppTheme.bodySmall(color: AppTheme.textSecondary),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBranchCard(Branch b) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: AppTheme.surfaceCard,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: b.isOpen ? AppTheme.borderColor : Colors.red.shade900.withValues(alpha: 0.5),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(9)),
            child: Stack(
              children: [
                SizedBox(
                  width: double.infinity,
                  height: 120,
                  child: EditorialImage(
                    imageUrl: b.image,
                    fit: BoxFit.cover,
                  ),
                ),
                Positioned(
                  top: 8,
                  left: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: b.isOpen
                          ? AppTheme.charcoal.withValues(alpha: 0.85)
                          : const Color(0xFFDC2626),
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(
                        color: b.isOpen ? AppTheme.accentGold.withValues(alpha: 0.5) : const Color(0xFFEF4444),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          b.isOpen ? Icons.access_time_filled : Icons.pause_circle_filled,
                          size: 11,
                          color: b.isOpen ? AppTheme.accentGold : Colors.white,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          b.isOpen ? b.hours : 'TẠM NGHỈ',
                          style: AppTheme.bodySmall(
                            color: b.isOpen ? AppTheme.textPrimary : Colors.white,
                            fontWeight: FontWeight.w700,
                            fontSize: 10,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        b.name,
                        style: AppTheme.headingSmall(fontSize: 16),
                      ),
                    ),
                    if (!b.isOpen)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.red.shade900.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: Colors.red.shade700, width: 0.8),
                        ),
                        child: Text(
                          'Ngưng nhận lịch',
                          style: AppTheme.bodySmall(
                            color: Colors.red.shade300,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.location_on_outlined, size: 14, color: AppTheme.accentGold),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        b.address,
                        style: AppTheme.bodySmall(color: AppTheme.textSecondary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Icon(Icons.access_time_rounded, size: 14, color: AppTheme.textSecondary),
                    const SizedBox(width: 4),
                    Text(
                      b.hours,
                      style: AppTheme.bodySmall(color: AppTheme.textSecondary),
                    ),
                    const Spacer(),
                    Text(
                      b.phone,
                      style: AppTheme.bodySmall(color: AppTheme.accentGold, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

typedef HomePage = HomeScreen;
