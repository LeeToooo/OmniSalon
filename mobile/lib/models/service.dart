import 'package:omni_salon_mobile/core/api/api_service.dart';

class SalonService {
  final String id;
  final String name;
  final String description;
  final int price;
  final int duration;
  final String category;
  final String image;
  final bool isCombo;

  int get durationMinutes => duration;

  SalonService({
    required this.id,
    required this.name,
    required this.description,
    required this.price,
    required this.duration,
    required this.category,
    required this.image,
    this.isCombo = false,
  });

  factory SalonService.fromJson(Map<String, dynamic> json) {
    final rawImg = json['image'] ?? json['HinhAnh'] ?? '';
    final isVipCombo = json['isCombo'] == true ||
        (json['id'] ?? json['MaCombo'] ?? '').toString().toUpperCase().startsWith('CB');

    final fallback = isVipCombo ? 'DichVu_Men/CBDV1.jpg' : 'DichVu_Men/DV1.jpg';
    final formattedImg = ApiService.getImageUrl(rawImg.toString(), fallback: fallback);

    final rawPrice = json['price'] ?? json['Gia'] ?? json['GiaCombo'] ?? json['DonGia'] ?? 120000;
    final num priceNum = rawPrice is num ? rawPrice : (num.tryParse(rawPrice.toString()) ?? 120000);

    final rawDur = json['durationMinutes'] ?? json['ThoiLuong'] ?? json['duration'] ?? 45;
    int durVal = 45;
    if (rawDur is num) {
      durVal = rawDur.toInt();
    } else {
      final m = RegExp(r'\d+').firstMatch(rawDur.toString());
      if (m != null) {
        durVal = int.tryParse(m.group(0)!) ?? 45;
      }
    }

    final rawCat = (json['category'] ?? json['LoaiDichVu'] ?? json['TenLoai'] ?? '').toString().trim();
    final nameStr = (json['name'] ?? json['TenDichVu'] ?? json['TenCombo'] ?? '').toString();
    final descStr = (json['description'] ?? json['MoTa'] ?? '').toString();

    String resolvedCat = rawCat;
    final combined = '$nameStr $descStr $rawCat'.toLowerCase();

    if (isVipCombo || combined.contains('combo')) {
      resolvedCat = 'Combo VIP';
    } else if (combined.contains('uốn') ||
        combined.contains('nhuộm') ||
        combined.contains('tẩy') ||
        combined.contains('perm') ||
        combined.contains('color')) {
      resolvedCat = 'Uốn & Nhuộm';
    } else if (combined.contains('râu') ||
        combined.contains('cạo mặt') ||
        combined.contains('ráy tai') ||
        combined.contains('facial') ||
        combined.contains('dưỡng sinh') ||
        combined.contains('gội') ||
        combined.contains('massage') ||
        combined.contains('phục hồi') ||
        combined.contains('chăm sóc') ||
        combined.contains('spa')) {
      resolvedCat = 'Dưỡng Sinh & Râu';
    } else {
      resolvedCat = 'Cắt & Tạo Kiểu';
    }

    return SalonService(
      id: json['id'] ?? json['MaDichVu'] ?? json['MaCombo'] ?? '',
      name: nameStr,
      description: descStr,
      price: priceNum.toInt(),
      duration: durVal,
      category: resolvedCat,
      image: formattedImg,
      isCombo: isVipCombo,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'price': price,
      'duration': duration,
      'category': category,
      'image': image,
      'isCombo': isCombo,
    };
  }
}
