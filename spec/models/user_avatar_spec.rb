# frozen_string_literal: true

require 'rails_helper'

RSpec.describe UserAvatar do
  describe 'thumbnail crop validation' do
    it 'rejects a zero-sized crop on active_storage avatars' do
      avatar = build(
        :user_avatar,
        backend: UserAvatar.backends[:active_storage],
        thumbnail_crop_w: 0,
        thumbnail_crop_h: 0,
      )

      expect(avatar).not_to be_valid
      expect(avatar.errors).to include(:thumbnail_crop_w, :thumbnail_crop_h)
    end

    it 'does not validate crops on legacy backends' do
      avatar = build(
        :user_avatar,
        backend: UserAvatar.backends[:s3_legacy_cdn],
        thumbnail_crop_w: 0,
        thumbnail_crop_h: 0,
      )

      avatar.valid?
      expect(avatar.errors).not_to include(:thumbnail_crop_w)
    end
  end

  describe 'thumbnail crop inside the image' do
    def build_upload(crop, file: Rack::Test::UploadedFile.new('spec/support/logo.jpg', 'image/jpeg'))
      x, y, w, h = crop
      build(
        :user_avatar,
        :pending,
        backend: UserAvatar.backends[:active_storage],
        thumbnail_crop_x: x,
        thumbnail_crop_y: y,
        thumbnail_crop_w: w,
        thumbnail_crop_h: h,
        private_image: file,
      )
    end

    it 'accepts a crop inside the uploaded image' do
      expect(build_upload([480, 0, 720, 720])).to be_valid
    end

    it 'rejects a crop that extends past the uploaded image' do
      avatar = build_upload([0, 189, 2252, 2252])

      expect(avatar).not_to be_valid
      expect(avatar.errors).to include(:thumbnail_crop_w)
    end

    it 'measures the image after applying its EXIF orientation' do
      rotated_jpeg = Tempfile.new(%w[rotated .jpg])
      Vips::Image.black(200, 100).mutate { it.set_type!(GObject::GINT_TYPE, 'orientation', 6) }.write_to_file(rotated_jpeg.path)
      rotated_upload = -> { Rack::Test::UploadedFile.new(rotated_jpeg.path, 'image/jpeg') }

      expect(build_upload([0, 100, 100, 100], file: rotated_upload.call)).to be_valid
      expect(build_upload([100, 0, 100, 100], file: rotated_upload.call)).not_to be_valid
    ensure
      rotated_jpeg&.close!
    end

    context 'with a stored image' do
      let(:avatar) do
        create(:user_avatar, backend: UserAvatar.backends[:active_storage], upload_file: true, thumbnail_crop_w: 100, thumbnail_crop_h: 100)
      end

      it 'rejects changing the crop to outside the image' do
        expect(avatar.update(thumbnail_crop_w: 200, thumbnail_crop_h: 200)).to be false
        expect(avatar.errors).to include(:thumbnail_crop_w)
      end

      it 'still allows saving an avatar whose existing crop is outside the image' do
        avatar.update_columns(thumbnail_crop_w: 200, thumbnail_crop_h: 200)

        expect(avatar.reload.update(status: UserAvatar.statuses[:deprecated])).to be true
      end
    end
  end
end
